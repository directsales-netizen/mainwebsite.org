import type { NextRequest } from 'next/server';
import { handleStripeWebhook } from '@/lib/stripe/handleWebhook';

export const runtime = 'nodejs';

/** Existing webhook URL. Signature verification and fulfillment are shared with /api/stripe/webhook. */
export function POST(request: NextRequest) {
  return handleStripeWebhook(request);
}
