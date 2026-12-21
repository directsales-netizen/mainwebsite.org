import type { ConfiguredOAuthProvider } from '@/lib/auth/config';
import { cn } from '@/design';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>
  );
}

/**
 * Plain <a> links, not next-auth/react's client signIn() — Auth.js's own
 * /api/auth/signin/:provider route redirects straight to the provider's
 * consent screen for OAuth-type providers, so no client JS or SessionProvider
 * is needed here, matching this app's otherwise dependency-light auth forms.
 *
 * Only free Google OAuth is offered; Apple and Microsoft buttons are not
 * rendered. When Google's env vars aren't set yet (see
 * getConfiguredOAuthProviders in src/lib/auth/config.ts) the button renders
 * disabled rather than being hidden, so it's visible as a next step.
 *
 * The callback URL carries no provider hint: oauth-complete reads the
 * provider from the signed Auth.js session instead.
 */
export default function SocialLoginButtons({
  providers,
  from,
}: {
  providers: Record<ConfiguredOAuthProvider, boolean>;
  from?: string;
}) {
  const id: ConfiguredOAuthProvider = 'google';
  const enabled = providers.google;
  const callbackUrl = `/api/customer/auth/oauth-complete${from ? `?from=${encodeURIComponent(from)}` : ''}`;
  const href = `/api/auth/signin/${id}?callbackUrl=${encodeURIComponent(callbackUrl)}`;

  return (
    <div className="flex flex-col gap-2">
      <a
        href={enabled ? href : undefined}
        aria-disabled={!enabled}
        title={enabled ? undefined : "Sign in with Google isn't set up yet"}
        className={cn(
          'flex items-center justify-center gap-2.5 rounded-md border border-neutral-silver px-4 py-3 text-body-sm font-body font-semibold text-neutral-white transition-colors duration-300',
          enabled ? 'hover:border-neutral-light-gray hover:bg-bg-secondary' : 'cursor-not-allowed opacity-50'
        )}
      >
        <GoogleIcon />
        Continue with Google
      </a>
    </div>
  );
}
