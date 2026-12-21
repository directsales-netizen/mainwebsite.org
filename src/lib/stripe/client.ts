import { NextResponse } from 'next/server';
import Stripe from 'stripe';

let client: Stripe | null = null;

/**
 * Same "disabled until configured" shape as requireAdminSession()/
 * requireCustomerSession() — every Stripe-touching route calls this first
 * and returns its 503 response as-is if Stripe isn't configured, rather
 * than throwing.
 */
export function requireStripeConfigured(): { stripe: Stripe; response: null } | { stripe: null; response: NextResponse } {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    console.warn('[stripe] STRIPE_SECRET_KEY is not set — payments are disabled until configured.');
    return { stripe: null, response: NextResponse.json({ error: 'Payments are not configured yet.' }, { status: 503 }) };
  }

  if (secretKey.startsWith('pk_')) {
    console.error('[stripe] STRIPE_SECRET_KEY holds a publishable key (pk_…). Replace it with the secret key (sk_…) from Stripe → Developers → API keys.');
    return { stripe: null, response: NextResponse.json({ error: "Online card payment isn't available right now. No charge was made. Please contact us to complete your order." }, { status: 503 }) };
  }

  // Fetch transport keeps Checkout calls working on the OpenNext Cloudflare
  // Worker, where Node's http client is not the runtime's network stack.
  if (!client) {
    client = new Stripe(secretKey, {
      httpClient: Stripe.createFetchHttpClient(),
      typescript: true,
      maxNetworkRetries: 1,
    });
  }
  return { stripe: client, response: null };
}
