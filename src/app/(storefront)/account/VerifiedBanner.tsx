'use client';

import { useSyncExternalStore } from 'react';
import { CheckCircle2, Mail, XCircle } from 'lucide-react';

type BannerState = 'verified' | 'failed' | 'registered' | null;

function readVerified(): BannerState {
  const params = new URLSearchParams(window.location.search);
  const value = params.get('verified');
  if (value === '1') return 'verified';
  if (params.get('registered') === '1') return 'registered';
  if (value === '0') return 'failed';
  return null;
}

function subscribe(): () => void {
  return () => {};
}

export default function VerifiedBanner() {
  // Read the query after hydration. A server snapshot of null matches the old
  // effect (the banner never rendered in the server HTML).
  const state = useSyncExternalStore(subscribe, readVerified, (): BannerState => null);

  if (!state) return null;

  if (state === 'registered') {
    return (
      <p className="flex items-center gap-2 rounded-md bg-accent-primary/10 px-4 py-3 text-body-sm font-body text-accent-primary" role="status">
        <Mail size={16} aria-hidden="true" /> Account created. We sent a verification link to your email. It expires in 24 hours.
      </p>
    );
  }

  return state === 'verified' ? (
    <p className="flex items-center gap-2 rounded-md bg-success/10 px-4 py-3 text-body-sm font-body text-success" role="status">
      <CheckCircle2 size={16} aria-hidden="true" /> Email verified — thanks!
    </p>
  ) : (
    <p className="flex items-center gap-2 rounded-md bg-error/10 px-4 py-3 text-body-sm font-body text-error" role="alert">
      <XCircle size={16} aria-hidden="true" /> That verification link is invalid or has expired.
    </p>
  );
}
