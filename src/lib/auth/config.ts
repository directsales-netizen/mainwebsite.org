
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { isGoogleEmailVerified } from '@/lib/auth/googleEmail';

/**
 * "Continue with Google" on /login and /register. Only free Google OAuth is
 * offered; Apple and Microsoft sign-in are not enabled. Auth.js is
 * used purely as the OAuth handshake engine here — it never becomes this
 * app's session system. After a provider redirects back, the signIn
 * callback below hands off to src/app/api/customer/auth/oauth-complete,
 * which creates/looks up the CustomerAccount and issues this app's own
 * ptn_customer_session cookie (src/lib/customer/session.ts) — the same one
 * password login/register issue. That keeps every existing consumer
 * (src/proxy.ts, checkout, /account/*) working unchanged regardless of
 * which method a customer signed in with.
 *
 * Same "disabled until configured" convention as Stripe/Resend/Vonage
 * (see .env.local): a provider is only added to the list, and its button
 * only enabled in the UI (getConfiguredOAuthProviders), once its client
 * id/secret are set.
 */
const providers = [];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET })
  );
}

export const { handlers, auth } = NextAuth({
  providers,
  session: { strategy: 'jwt' },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === 'google') return isGoogleEmailVerified(profile);
      return true;
    },
    async jwt({ token, account, profile }) {
      // Record which provider actually completed the handshake so
      // oauth-complete never has to trust a ?provider= query parameter.
      if (account?.provider) token.oauthProvider = account.provider;
      if (account?.provider === 'google') token.googleEmailVerified = isGoogleEmailVerified(profile);
      return token;
    },
    async session({ session, token }) {
      session.googleEmailVerified = token.googleEmailVerified === true;
      session.oauthProvider = typeof token.oauthProvider === 'string' ? token.oauthProvider : undefined;
      return session;
    },
  },
  // Reuses the same secret the password-based customer session codec signs
  // with (src/lib/customer/session.ts) rather than requiring a second secret
  // just for the OAuth handshake — set AUTH_SECRET separately if you'd
  // rather rotate them independently.
  secret: process.env.AUTH_SECRET ?? process.env.SESSION_SECRET,
});

/** Only free Google OAuth is offered to buyers. */
export type ConfiguredOAuthProvider = 'google';

/** Server-only — read by /login and /register to decide whether the Google button renders enabled vs. disabled. */
export function getConfiguredOAuthProviders(): Record<ConfiguredOAuthProvider, boolean> {
  return {
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };
}
