import { loginErrorMessage } from '@/lib/auth/oauthCompletion';

/** Alert banner for /login?error=... (failed Google sign-in, expired magic link, etc.). */
export default function LoginErrorBanner({ error }: { error: string | string[] | undefined }) {
  const message = loginErrorMessage(error);
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-6 rounded-md border border-error/40 bg-error/10 px-4 py-3 text-body-sm font-body text-error"
    >
      {message}
    </p>
  );
}
