const HOSTED_CHECKOUT_HOSTS = new Set(['checkout.stripe.com', 'buy.stripe.com']);

/** True only for Stripe-hosted Checkout and Payment Link pages. */
export function isStripeHostedCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && HOSTED_CHECKOUT_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export type StripePostResult = {
  url?: string;
  preview?: boolean;
  code?: string;
  message: string;
  ok: boolean;
};

interface StripeJson {
  url?: unknown;
  preview?: unknown;
  code?: unknown;
  message?: unknown;
  error?: unknown;
}

/** Posts to a same-origin Stripe route and refuses to follow any non-Stripe URL. */
export async function postStripeJson(path: '/api/stripe/checkout' | '/api/stripe/payment-link', body: unknown): Promise<StripePostResult> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, message: "We couldn't reach checkout. Check your connection and try again." };
  }

  const data = (await response.json().catch(() => null)) as StripeJson | null;
  const message = typeof data?.message === 'string' ? data.message : typeof data?.error === 'string' ? data.error : 'Something went wrong starting checkout.';
  const code = typeof data?.code === 'string' ? data.code : undefined;

  if (data?.preview === true) {
    return { ok: true, preview: true, code, message };
  }

  if (!response.ok) {
    return { ok: false, code, message };
  }

  if (typeof data?.url === 'string' && isStripeHostedCheckoutUrl(data.url)) {
    return { ok: true, url: data.url, message };
  }

  return { ok: false, code, message: 'Checkout did not return a Stripe payment page. No charge was started.' };
}
