'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { accessibility, buttonVariants, cn, inputVariants, spacing } from '@/design';
import Logo from '@/components/Logo';

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-primary px-6">
      <div className="w-full max-w-sm rounded-lg border border-neutral-titanium/20 bg-bg-secondary p-8 shadow-elevation">{children}</div>
    </div>
  );
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(body.error ?? 'Unable to reset your password.');
        setIsSubmitting(false);
        return;
      }

      setPassword('');
      setConfirmPassword('');
      setDone(true);
    } catch {
      setError('Unable to reach the server. Please try again.');
      setIsSubmitting(false);
    }
  }

  if (!token) {
    return (
      <Card>
        <div className="text-center">
          <p role="alert" className="text-body-sm font-body text-error">
            This reset link is missing its token. Request a new one from the login page.
          </p>
          <Link href="/admin/login" className={cn(accessibility.focusRing, 'mt-4 inline-block text-body-sm font-body text-neutral-silver underline')}>
            Back to Admin Login
          </Link>
        </div>
      </Card>
    );
  }

  if (done) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo variant="icon" />
          <h1 className="mt-2 text-h4 font-heading font-bold text-neutral-white">Password reset</h1>
          <p role="status" className="text-body-sm font-body text-neutral-silver">
            Your admin password has been updated. Any other reset links are no longer valid.
          </p>
          <Link
            href="/admin/login"
            className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'mt-4 inline-flex items-center justify-center gap-2')}
          >
            <KeyRound size={16} aria-hidden="true" />
            Go to Admin Login
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-col items-center gap-2 text-center">
        <Logo variant="icon" />
        <h1 className="mt-2 text-h4 font-heading font-bold text-neutral-white">Choose a new password</h1>
        <p className="text-body-sm font-body text-neutral-silver">Reset your Premium TechNoir admin password</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <div>
          <label htmlFor="password" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            New password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputVariants.base}
          />
          <p className="mt-1 text-body-sm font-body text-neutral-silver">At least 12 characters.</p>
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-1.5 block text-label-md font-body text-neutral-light-gray">
            Confirm new password
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className={inputVariants.base}
          />
        </div>

        {error && (
          <div role="alert" className="text-body-sm font-body text-error">
            <p>{error}</p>
            <Link href="/admin/login" className={cn(accessibility.focusRing, 'mt-1 inline-block underline')}>
              Back to Admin Login
            </Link>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={cn(buttonVariants.primary, spacing.buttonPadding, accessibility.focusRing, 'mt-2 flex items-center justify-center gap-2')}
        >
          <KeyRound size={16} aria-hidden="true" />
          {isSubmitting ? 'Resetting…' : 'Reset password'}
        </button>
      </form>
    </Card>
  );
}

export default function AdminResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
