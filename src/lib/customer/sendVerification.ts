import { sendVerificationEmail } from '@/lib/email/resend';
import { countRecentVerificationTokens, createVerificationToken, VERIFICATION_EMAILS_PER_HOUR } from './emailVerification';

export type IssueVerificationResult =
  | { status: 'sent' }
  | { status: 'rate-limited' }
  | { status: 'not-sent'; reason: 'not-configured' | 'send-failed' };

/**
 * Issues a fresh single-use verification link and emails it. Never throws on
 * email delivery problems; storage errors still propagate to the caller.
 */
export async function issueVerificationEmail(email: string, origin: string): Promise<IssueVerificationResult> {
  if ((await countRecentVerificationTokens(email)) >= VERIFICATION_EMAILS_PER_HOUR) {
    return { status: 'rate-limited' };
  }
  const token = await createVerificationToken(email);
  const result = await sendVerificationEmail(email, token, origin);
  if (!result.sent) {
    console.warn(`[customer/verify] verification email not sent: ${result.reason}`);
    return { status: 'not-sent', reason: result.reason };
  }
  return { status: 'sent' };
}
