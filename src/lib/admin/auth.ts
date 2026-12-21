/**
 * Node-only admin credential verification. Never import this from
 * src/proxy.ts or src/lib/admin/session.ts — the Edge runtime doesn't have
 * `node:crypto`. This module is only used by the login route handler, which
 * runs on the Node runtime by default. Password hashing itself lives in
 * src/lib/security/password.ts, shared with customer auth.
 */

import { verifyPasswordHash } from '@/lib/security/password';
import { getAdminUserByEmail } from '@/lib/admin/users';
import type { SessionRole } from '@/lib/admin/session';
import {
  configuredAdminEmail,
  d1GetAdminPasswordOverride,
  getAdminResetD1,
  normalizeEmail,
} from '@/lib/admin/passwordResetStore';
import type { D1DatabaseLike } from '@/lib/booking/d1Store';

/**
 * This app has exactly one real login (ADMIN_EMAIL/ADMIN_PASSWORD_HASH) — there
 * is no multi-account auth system, so role can't be looked up from a user
 * record. ADMIN_ROLE lets an operator downgrade that single account away from
 * SuperAdmin (e.g. to keep visitor analytics off by default); unset defaults
 * to SuperAdmin since it's the only account that can sign in at all.
 */
export function getConfiguredAdminRole(): 'SuperAdmin' | 'admin' | 'editor' | 'viewer' {
  const role = process.env.ADMIN_ROLE;
  if (role === 'admin' || role === 'editor' || role === 'viewer') return role;
  return 'SuperAdmin';
}

/**
 * Reads the D1 password-hash override for ADMIN_EMAIL, if one was set by the
 * "Forgot password" reset flow. Returns null (fall back to
 * ADMIN_PASSWORD_HASH) when D1 isn't bound, the tables don't exist yet, or
 * no override row exists. Never logs the hash.
 */
export async function getAdminPasswordOverride(email: string, db?: D1DatabaseLike | null): Promise<string | null> {
  const resolvedDb = db === undefined ? await getAdminResetD1() : db;
  if (!resolvedDb) return null;
  try {
    return await d1GetAdminPasswordOverride(resolvedDb, email);
  } catch {
    console.warn('[admin/auth] Could not read the D1 admin password override — falling back to ADMIN_PASSWORD_HASH.');
    return null;
  }
}

/**
 * Verifies the single env-var admin account. The stored hash is the D1
 * override (admin_credentials) when one exists, otherwise
 * process.env.ADMIN_PASSWORD_HASH. `db` is injectable for tests.
 */
export async function verifyCredentials(email: string, password: string, db?: D1DatabaseLike | null): Promise<boolean> {
  const adminEmail = configuredAdminEmail();
  if (!adminEmail) {
    console.warn('[admin/auth] ADMIN_EMAIL is not set — admin login is disabled until configured.');
    return false;
  }

  if (normalizeEmail(email) !== adminEmail) return false;

  const overrideHash = await getAdminPasswordOverride(adminEmail, db);
  const passwordHash = overrideHash ?? process.env.ADMIN_PASSWORD_HASH;

  if (!passwordHash) {
    console.warn('[admin/auth] ADMIN_PASSWORD_HASH is not set and no D1 override exists — admin login is disabled until configured.');
    return false;
  }

  return verifyPasswordHash(password, passwordHash);
}

/**
 * Resolves a login attempt against either the single env-var "break-glass"
 * account (verifyCredentials — unchanged, always SuperAdmin-configured role)
 * or a real invited account activated via src/lib/admin/users.ts. Checked in
 * that order so the bootstrap account always works even if it collides with
 * an invited email.
 */
export async function resolveAdminLogin(email: string, password: string): Promise<{ email: string; role: SessionRole } | null> {
  if (await verifyCredentials(email, password)) {
    return { email, role: getConfiguredAdminRole() };
  }

  const user = await getAdminUserByEmail(email);
  if (!user || user.status !== 'active' || !user.passwordHash) return null;
  if (!verifyPasswordHash(password, user.passwordHash)) return null;

  return { email: user.email, role: user.role };
}
