#!/usr/bin/env node
/**
 * Payment connectivity harness (Stripe + PayPal) — READ-ONLY, no charges.
 *
 * What it does:
 *   1. Stripe:  GET /v1/balance with STRIPE_SECRET_KEY (read-only call; proves key + API reachability).
 *   2. PayPal:  OAuth client-credentials token request (does not create orders or move money).
 *   3. Webhooks: POSTs an UNSIGNED empty event to this app's webhook routes and expects a rejection.
 *      A 2xx here would mean signature verification is NOT enforced — reported as FAIL.
 *   4. Checkout page: GET /checkout returns 200.
 *
 * Safety:
 *   - Secrets are read from the environment only and never printed.
 *   - Live credentials (sk_live_* or PAYPAL_ENV=live) are refused unless you pass --allow-live.
 *     Even then only the read-only calls above run.
 *   - Nothing is created, captured, refunded or written.
 *
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_... PAYPAL_CLIENT_ID=... PAYPAL_CLIENT_SECRET=... \
 *     node scripts/payment-connectivity.mjs [--base http://localhost:3000] [--allow-live]
 *
 * Exit code: 0 if no FAIL, 1 otherwise. SKIP (not configured) is not a failure.
 */

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

export function createTestHarness(title) {
  const results = [];
  const record = (status, name, detail = '') => {
    results.push({ status, name, detail });
    const icon = { PASS: '✔', FAIL: '✘', SKIP: '–', WARN: '!' }[status];
    console.log(`  ${icon} ${status.padEnd(4)} ${name}${detail ? ` — ${detail}` : ''}`);
  };
  console.log(`\n${title}\n${'='.repeat(title.length)}`);
  return {
    pass: (n, d) => record('PASS', n, d),
    fail: (n, d) => record('FAIL', n, d),
    skip: (n, d) => record('SKIP', n, d),
    warn: (n, d) => record('WARN', n, d),
    finish() {
      const count = (s) => results.filter((r) => r.status === s).length;
      console.log(`\n${count('PASS')} passed, ${count('FAIL')} failed, ${count('WARN')} warnings, ${count('SKIP')} skipped\n`);
      return count('FAIL') === 0 ? 0 : 1;
    },
  };
}

const withTimeout = (ms = 15000) => ({ signal: AbortSignal.timeout(ms) });

async function checkStripe(h, allowLive) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return h.skip('Stripe API', 'STRIPE_SECRET_KEY not set');
  const mode = key.startsWith('sk_live_') || key.startsWith('rk_live_') ? 'live' : 'test';
  if (mode === 'live' && !allowLive) {
    return h.skip('Stripe API', 'live key detected — refusing without --allow-live');
  }
  try {
    const res = await fetch('https://api.stripe.com/v1/balance', {
      headers: { Authorization: `Bearer ${key}` },
      ...withTimeout(),
    });
    if (res.ok) h.pass('Stripe API (GET /v1/balance)', `${mode} mode, HTTP ${res.status}`);
    else h.fail('Stripe API (GET /v1/balance)', `${mode} mode, HTTP ${res.status} (bad key or missing permission)`);
  } catch (e) {
    h.fail('Stripe API (GET /v1/balance)', `network error: ${e.message}`);
  }
  const pk = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!pk) h.warn('Stripe publishable key', 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY not set');
  else if (pk.startsWith('pk_live_') !== (mode === 'live')) h.fail('Stripe key pair', 'publishable and secret keys are in different modes');
  else h.pass('Stripe key pair', `publishable key matches ${mode} mode`);
  if (!process.env.STRIPE_WEBHOOK_SECRET) h.warn('Stripe webhook secret', 'STRIPE_WEBHOOK_SECRET not set (webhook returns 503)');
  else h.pass('Stripe webhook secret', 'present');
}

async function checkPayPal(h, allowLive) {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) return h.skip('PayPal OAuth', 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET not set');
  const live = process.env.PAYPAL_ENV === 'live';
  if (live && !allowLive) return h.skip('PayPal OAuth', 'PAYPAL_ENV=live — refusing without --allow-live');
  const base = live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  try {
    const res = await fetch(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      ...withTimeout(),
    });
    if (res.ok) h.pass('PayPal OAuth token', `${live ? 'live' : 'sandbox'}, HTTP ${res.status}`);
    else h.fail('PayPal OAuth token', `${live ? 'live' : 'sandbox'}, HTTP ${res.status} (bad credentials or wrong environment)`);
  } catch (e) {
    h.fail('PayPal OAuth token', `network error: ${e.message}`);
  }
  if (!process.env.PAYPAL_WEBHOOK_ID) h.warn('PayPal webhook id', 'PAYPAL_WEBHOOK_ID not set (signature check will always fail)');
  else h.pass('PayPal webhook id', 'present');
}

async function checkApp(h, base) {
  try {
    const res = await fetch(`${base}/checkout`, { redirect: 'manual', ...withTimeout() });
    if (res.status === 200) h.pass('Checkout page', `HTTP 200 at ${base}/checkout`);
    else h.warn('Checkout page', `HTTP ${res.status} at ${base}/checkout (redirect or gated — may be intended in browse-only mode)`);
  } catch (e) {
    return h.skip('App endpoints', `${base} unreachable (${e.message}) — start the app or pass --base`);
  }
  for (const path of ['/api/webhooks/stripe', '/api/webhooks/paypal']) {
    try {
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        ...withTimeout(),
      });
      if (res.status >= 200 && res.status < 300) h.fail(`Webhook ${path}`, `accepted an UNSIGNED event (HTTP ${res.status}) — signature not enforced`);
      else if (res.status === 503) h.warn(`Webhook ${path}`, 'HTTP 503 — payment provider/secret not configured on this deployment');
      else if (res.status === 404) h.fail(`Webhook ${path}`, 'HTTP 404 — route not deployed');
      else h.pass(`Webhook ${path}`, `reachable, unsigned event rejected (HTTP ${res.status})`);
    } catch (e) {
      h.fail(`Webhook ${path}`, `network error: ${e.message}`);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const base = opt('--base', 'http://localhost:3000').replace(/\/$/, '');
  const allowLive = flag('--allow-live');
  const h = createTestHarness(`Payment connectivity — ${base}`);
  await checkStripe(h, allowLive);
  await checkPayPal(h, allowLive);
  await checkApp(h, base);
  process.exit(h.finish());
}
