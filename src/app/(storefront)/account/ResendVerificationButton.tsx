'use client';

import { useState } from 'react';
import { accessibility, cn } from '@/design';

type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'error'; message: string };

export default function ResendVerificationButton() {
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function resend() {
    setState({ kind: 'sending' });
    const response = await fetch('/api/customer/auth/resend-verification', { method: 'POST' }).catch(() => null);
    if (response?.ok) {
      setState({ kind: 'sent' });
      return;
    }
    const data = (await response?.json().catch(() => null)) as { error?: string } | null;
    setState({ kind: 'error', message: data?.error ?? 'Could not send the email. Try again later.' });
  }

  return (
    <span className="mt-1 flex flex-wrap items-center gap-2 text-caption font-body" aria-live="polite">
      {state.kind === 'sent' ? (
        <span className="text-success">Sent. Check your inbox for a new link.</span>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={state.kind === 'sending'}
          className={cn('font-semibold text-accent-primary hover:underline disabled:opacity-60', accessibility.focusRing)}
        >
          {state.kind === 'sending' ? 'Sending…' : 'Resend verification email'}
        </button>
      )}
      {state.kind === 'error' && <span role="alert" className="text-error">{state.message}</span>}
    </span>
  );
}
