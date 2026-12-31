'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { accessibility, buttonVariants, cn, inputVariants, spacing } from '@/design';
import { safeInternalPath } from '@/lib/security/safeRedirect';
import { adminGoogleErrorMessage } from '@/lib/admin/googleAuthMessages';
import Logo from '@/components/Logo';
import { ToggleField } from '@/components/admin/FormFields';

function LoginFormInner({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(adminGoogleErrorMessage(searchParams.get('error')));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);

  const destination = safeInternalPath(searchParams.get('from'), '/admin');
  const googleHref = googleEnabled
    ? `/api/auth/signin/google?callbackUrl=${encodeURIComponent(`/api/admin/auth/oauth-complete?from=${encodeURIComponent(destination)}`)}`
    : undefined;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ?? 'Unable to sign in.');
        setIsSubmitting(false);
        return;
      }

      router.push(destination);
      router.refresh();
    } catch {
      setError('Unable to reach the server. Please try again.');
      setIsSubmitting(false);
    }
  }

  async function handleForgotSubmit(event: React.FormEvent) {
    event.preventDefault();
    setForgotError(null);
    setForgotMessage(null);
    setIsSendingReset(true);
    try {
      const response = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setForgotError(body.error ?? 'Unable to send a reset link right now.');
      } else {
        setForgotMessage(
          body.message ??
            'If that email matches the admin account, a password reset link is sent only when outbound email is configured. Allowlisted Google accounts can sign in without a password.'
        );
      }
    } catch {
      setForgotError('Unable to reach the server. Please try again.');
    } finally {
      setIsSendingReset(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-primary px-6">
      <div className="w-full max-w-sm rounded-lg border border-neutral-titanium/20 bg-bg-secondary p-8 shadow-elevation">
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo variant="icon" />
          <h1 className="mt-2 text-h4 font-heading font-bold text-neutral-white">Admin Login</h1>
          <p className="text-body-sm font-body text-neutral-silver">Sign in with an allowlisted Google account</p>
        </div>

        <div className="mt-6">
          <a
            href={googleHref}
            aria-disabled={!googleEnabled}
            title={googleEnabled ? undefined : "Google sign-in isn't set up yet"}
            className={cn(
              'flex items-center justify-center gap-2.5 rounded-md border border-neutral-silver px-4 py-3 text-body-sm font-body font-semibold text-neutral-white transition-colors duration-300',
              googleEnabled ? 'hover:border-neutral-light-gray hover:bg-bg-primary' : 'cursor-not-allowed opacity-50',
              accessibility.focusRing
            )}
          >
            Continue with Google
          </a>
        </div>

        <div className="mt-6 flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-neutral-titanium/30" />
          <span className="text-caption font-body text-neutral-silver">or use a password</span>
          <div className="h-px flex-1 bg-neutral-titanium/30" />
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
              Username
            </label>
            <input
              id="email"
              type="text"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputVariants.base}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={inputVariants.base}
            />
          </div>

          <ToggleField
            id="rememberMe"
            label="Keep me logged in on this device"
            checked={rememberMe}
            onChange={setRememberMe}
          />

          {error && (
            <p role="alert" className="text-body-sm font-body text-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'mt-2 flex items-center justify-center gap-2')}
          >
            <Lock size={16} aria-hidden="true" />
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            aria-expanded={showForgot}
            aria-controls="forgot-password-panel"
            onClick={() => {
              setShowForgot((value) => !value);
              setForgotMessage(null);
              setForgotError(null);
              if (!forgotEmail) setForgotEmail(email);
            }}
            className={cn(accessibility.focusRing, 'text-body-sm font-body text-neutral-silver underline-offset-4 hover:text-neutral-white hover:underline')}
          >
            Forgot password?
          </button>
        </div>

        {showForgot && (
          <div id="forgot-password-panel" className="mt-4 rounded-md border border-neutral-titanium/20 p-4">
            <form onSubmit={handleForgotSubmit} className="flex flex-col gap-3">
              <p className="text-body-sm font-body text-neutral-silver">
                Password reset email is sent only when outbound mail is configured. If no message arrives, use Continue with Google.
              </p>
              <div>
                <label htmlFor="forgotEmail" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
                  Admin email
                </label>
                <input
                  id="forgotEmail"
                  type="email"
                  autoComplete="email"
                  required
                  value={forgotEmail}
                  onChange={(event) => setForgotEmail(event.target.value)}
                  className={inputVariants.base}
                />
              </div>

              {forgotError && (
                <p role="alert" className="text-body-sm font-body text-error">
                  {forgotError}
                </p>
              )}
              {forgotMessage && (
                <p role="status" className="text-body-sm font-body text-neutral-light-gray">
                  {forgotMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSendingReset}
                className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'flex items-center justify-center gap-2')}
              >
                {isSendingReset ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  return (
    <Suspense fallback={null}>
      <LoginFormInner googleEnabled={googleEnabled} />
    </Suspense>
  );
}
