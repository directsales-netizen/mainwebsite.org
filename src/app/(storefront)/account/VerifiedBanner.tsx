'use client';

import { useSyncExternalStore } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

type BannerState = 'verified' | 'failed' | null;

function readVerified(): BannerState {
  const value = new URLSearchParams(window.location.search).get('verified');
  if (value === '1') return 'verified';
  if (value === '0') return 'failed';
  return null;
}

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('verified');
    const next = value === '1' ? 'verified' : value === '0' ? 'failed' : null;
    if (!next) return;
    // Deferred so the URL is read after paint without a synchronous setState in the effect.
    const id = window.setTimeout(() => setState(next), 0);
    return () => window.clearTimeout(id);
  }, []);
function subscribe(): () => void {
  return () => {};
}

export default function VerifiedBanner() {
  // Read the query after hydration. A server snapshot of null matches the old
  // effect (the banner never rendered in the server HTML).
  const state = useSyncExternalStore(subscribe, readVerified, (): BannerState => null);

  if (!state) return null;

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
