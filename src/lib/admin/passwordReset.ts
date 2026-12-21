/**
 * Admin "Forgot password" flow logic (framework-free so it can be unit tested
 * without Next.js). Route handlers in src/app/api/admin/forgot-password and
 * src/app/api/admin/reset-password are thin wrappers around these functions.
 *
 * Security properties:
 * - The forgot-password response is always the same generic message.
 * - Reset links are only ever emailed to the configured ADMIN_EMAIL.
 * - Only SHA-256 hashes of 32-byte random tokens are stored; tokens expire
 *   after 15 minutes and are single-use.
 * - Raw tokens and password hashes are never logged or returned.
 */

import type { D1DatabaseLike } from '@/lib/booking/d1Store';
import { hashPassword } from '@/lib/security/password';
import { validatePasswordAgainstPolicy } from '@/lib/security/passwordPolicy';
import type { PasswordPolicy } from '@/types/admin';
import type { SendEmailResult } from '@/lib/email/resend';
import {
  RESET_TOKEN_TTL_MS,
  configuredAdminEmail,
  d1CheckResetToken,
  d1ConsumeResetToken,
  d1CountRecentResetTokens,
  d1InsertResetToken,
  d1InvalidateOtherResetTokens,
  d1InvalidateResetToken,
  d1PurgeOldResetTokens,
  d1UpsertAdminPasswordHash,
  generateResetToken,
  hashResetToken,
  isWellFormedResetToken,
  normalizeEmail,
} from '@/lib/admin/passwordResetStore';

export const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If that email matches the admin account, a password reset link has been sent.';

export const RESET_LINK_INVALID_MESSAGE = 'This reset link is invalid or has expired. Request a new one from the login page.';

/** Max reset emails per rolling window, across all requesters (durable, D1-backed). */
export const RESET_GLOBAL_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
/** Max reset emails per requesting IP per rolling window (durable, D1-backed). */
export const RESET_PER_IP_LIMIT = { max: 3, windowMs: 60 * 60 * 1000 };

export const RESET_PASSWORD_MAX_LENGTH = 256;
export const RESET_PASSWORD_MIN_LENGTH = 12;

type SendResetEmail = (to: string, token: string, origin: string) => Promise<SendEmailResult>;

export interface ForgotPasswordDeps {
  db: D1DatabaseLike | null;
  sendResetEmail: SendResetEmail;
  now?: () => number;
}

export interface FlowResult {
  status: number;
  body: Record<string, unknown>;
}

function genericOk(): FlowResult {
  return { status: 200, body: { ok: true, message: FORGOT_PASSWORD_GENERIC_MESSAGE } };
}

export async function handleForgotPassword(
  input: { email: unknown; ip: string | null; origin: string },
  deps: ForgotPasswordDeps
): Promise<FlowResult> {
  const now = deps.now ?? Date.now;
  const submitted = typeof input.email === 'string' ? normalizeEmail(input.email) : '';
  const adminEmail = configuredAdminEmail();

  // Non-matching (or malformed) requests get the identical response and do no work.
  if (!adminEmail || !submitted || submitted !== adminEmail) return genericOk();

  if (!deps.db) {
    console.warn('[admin/forgot-password] BOOKING_DB is not bound — password reset is unavailable.');
    return genericOk();
  }

  try {
    const nowMs = now();
    const [globalCount, ipCount] = await Promise.all([
      d1CountRecentResetTokens(deps.db, nowMs - RESET_GLOBAL_LIMIT.windowMs),
      d1CountRecentResetTokens(deps.db, nowMs - RESET_PER_IP_LIMIT.windowMs, input.ip),
    ]);
    if (globalCount >= RESET_GLOBAL_LIMIT.max || ipCount >= RESET_PER_IP_LIMIT.max) {
      console.warn('[admin/forgot-password] Reset request rate limit reached — no email sent.');
      return genericOk();
    }

    const token = generateResetToken();
    const tokenHash = await hashResetToken(token);
    await d1InsertResetToken(deps.db, {
      tokenHash,
      email: adminEmail,
      createdAt: nowMs,
      expiresAt: nowMs + RESET_TOKEN_TTL_MS,
      requestIp: input.ip,
    });
    void d1PurgeOldResetTokens(deps.db, nowMs).catch(() => undefined);

    // Strictly the configured ADMIN_EMAIL — never the submitted string.
    const result = await deps.sendResetEmail(adminEmail, token, input.origin);
    if (!result.sent) {
      console.warn(`[admin/forgot-password] Reset email was not sent (${result.reason}).`);
      await d1InvalidateResetToken(deps.db, tokenHash, new Date(nowMs).toISOString());
    }
  } catch {
    console.error('[admin/forgot-password] Reset request could not be processed.');
  }

  return genericOk();
}

export interface ResetPasswordDeps {
  db: D1DatabaseLike | null;
  passwordPolicy: PasswordPolicy;
  now?: () => number;
}

export async function handleResetPassword(
  input: { token: unknown; password: unknown; confirmPassword?: unknown },
  deps: ResetPasswordDeps
): Promise<FlowResult> {
  const now = deps.now ?? Date.now;
  const invalidLink: FlowResult = { status: 400, body: { error: RESET_LINK_INVALID_MESSAGE } };

  if (!isWellFormedResetToken(input.token)) return invalidLink;
  if (typeof input.password !== 'string' || !input.password) {
    return { status: 400, body: { error: 'A new password is required.' } };
  }
  if (input.confirmPassword !== undefined && input.confirmPassword !== input.password) {
    return { status: 400, body: { error: 'Passwords do not match.' } };
  }
  if (input.password.length > RESET_PASSWORD_MAX_LENGTH) {
    return { status: 400, body: { error: `Password must be at most ${RESET_PASSWORD_MAX_LENGTH} characters.` } };
  }

  const policy: PasswordPolicy = {
    ...deps.passwordPolicy,
    minLength: Math.max(deps.passwordPolicy.minLength, RESET_PASSWORD_MIN_LENGTH),
  };
  const policyError = validatePasswordAgainstPolicy(input.password, policy);
  if (policyError) return { status: 400, body: { error: policyError } };

  if (!deps.db) {
    return { status: 503, body: { error: 'Password reset is unavailable right now.' } };
  }

  const adminEmail = configuredAdminEmail();
  if (!adminEmail) return invalidLink;

  try {
    const tokenHash = await hashResetToken(input.token);
    const check = await d1CheckResetToken(deps.db, tokenHash, now());
    if (check.state !== 'valid' || check.email !== adminEmail) return invalidLink;

    // Single-use guard: only one concurrent request can consume the token.
    const consumedEmail = await d1ConsumeResetToken(deps.db, tokenHash, now());
    if (!consumedEmail || consumedEmail !== adminEmail) return invalidLink;

    const nowIso = new Date(now()).toISOString();
    const passwordHash = hashPassword(input.password);
    await d1UpsertAdminPasswordHash(deps.db, adminEmail, passwordHash, nowIso);
    await d1InvalidateOtherResetTokens(deps.db, adminEmail, tokenHash, nowIso);
  } catch {
    console.error('[admin/reset-password] Password reset could not be completed.');
    return { status: 500, body: { error: 'Password reset could not be completed. Please try again.' } };
  }

  return { status: 200, body: { ok: true, message: 'Your password has been reset. You can now sign in.' } };
}
