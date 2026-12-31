import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  ensureStripeCheckoutSchema,
  d1StashPendingCheckout,
  d1GetPendingCheckout,
  d1DeletePendingCheckout,
  d1HasProcessedEvent,
  d1MarkEventProcessed,
  d1ClaimEvent,
  d1ReleaseEvent,
  d1AllocateOrderId,
  d1SaveOrder,
  d1GetOrder,
  d1FindOrderByProviderReference,
  d1ListOrders,
} from '../src/lib/checkout/d1CheckoutStore.ts';

test('wrangler.jsonc holds no Stripe checkout flags or secret values', () => {
  const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(cfg, /"STOREFRONT_PUBLIC_BROWSE_ONLY": "0"/);
  assert.match(cfg, /"STOREFRONT_PREVIEW_ORDERS_PAUSED": "0"/);
  assert.match(cfg, /"STOREFRONT_SHOW_PRICES": "1"/);
  assert.equal(cfg.includes('STRIPE_'), false);
  assert.equal(/(sk|rk)_live_[A-Za-z0-9]|whsec_[A-Za-z0-9]/.test(cfg), false);
  assert.equal(/"(routes|workers_dev|preview_urls)"/.test(cfg), false);
});

// ---- D1 backing -------------------------------------------------------------

/** Minimal D1-compatible adapter over node:sqlite, matching D1 result shapes ({ meta: { changes } }). */
function createSqliteD1() {
  const db = new DatabaseSync(':memory:');
  return {
    raw: db,
    prepare(query) {
      let params = [];
      const stmt = {
        bind(...values) {
          params = values;
          return stmt;
        },
        async run() {
          const r = db.prepare(query).run(...params);
          return { success: true, meta: { changes: Number(r.changes) } };
        },
        async first() {
          return db.prepare(query).get(...params) ?? null;
        },
        async all() {
          return { results: db.prepare(query).all(...params) };
        },
      };
      return stmt;
    },
  };
}

test('D1 schema is additive: migration file only creates new tables and matches lazy schema', async () => {
  const migration = readFileSync(new URL('../migrations/booking/0003_stripe_checkout.sql', import.meta.url), 'utf8');
  assert.equal(/\b(DROP|ALTER|DELETE|UPDATE)\b/i.test(migration.replace(/^--.*$/gm, '')), false);
  assert.equal(/\b(bookings|quote_requests)\b/.test(migration.replace(/^--.*$/gm, '')), false);
  const d1 = createSqliteD1();
  d1.raw.exec('CREATE TABLE bookings (id TEXT PRIMARY KEY)');
  d1.raw.exec("INSERT INTO bookings VALUES ('b1')");
  d1.raw.exec(migration);
  d1.raw.exec(migration); // idempotent
  await ensureStripeCheckoutSchema(d1);
  assert.equal(d1.raw.prepare('SELECT COUNT(*) AS n FROM bookings').get().n, 1);
});

test('D1 pending checkouts round-trip, expire, and delete', async () => {
  const d1 = createSqliteD1();
  const pending = { email: 'buyer@example.com', subtotal: 19.99, items: [{ productId: 'p1', quantity: 1 }] };
  await d1StashPendingCheckout(d1, 'cs_live_1', pending, 3600);
  assert.deepEqual(await d1GetPendingCheckout(d1, 'cs_live_1'), pending);
  assert.equal(await d1GetPendingCheckout(d1, 'cs_missing'), null);

  await d1StashPendingCheckout(d1, 'cs_expired', pending, -10);
  assert.equal(await d1GetPendingCheckout(d1, 'cs_expired'), null);

  await d1DeletePendingCheckout(d1, 'cs_live_1');
  assert.equal(await d1GetPendingCheckout(d1, 'cs_live_1'), null);
});

test('D1 processed-event ledger records, claims atomically, and releases', async () => {
  const d1 = createSqliteD1();
  assert.equal(await d1HasProcessedEvent(d1, 'evt_1'), false);
  await d1MarkEventProcessed(d1, 'evt_1', 3600);
  assert.equal(await d1HasProcessedEvent(d1, 'evt_1'), true);

  assert.equal(await d1ClaimEvent(d1, 'evt_2', 3600), true);
  assert.equal(await d1ClaimEvent(d1, 'evt_2', 3600), false);
  await d1ReleaseEvent(d1, 'evt_2');
  assert.equal(await d1ClaimEvent(d1, 'evt_2', 3600), true);

  await d1MarkEventProcessed(d1, 'evt_old', -10);
  assert.equal(await d1HasProcessedEvent(d1, 'evt_old'), false);
  assert.equal(await d1ClaimEvent(d1, 'evt_old', 3600), true);
});

test('D1 orders allocate sequential ids, persist, and look up by provider reference', async () => {
  const d1 = createSqliteD1();
  const id1 = await d1AllocateOrderId(d1);
  const id2 = await d1AllocateOrderId(d1);
  assert.equal(id1, 'PTN-48600');
  assert.equal(id2, 'PTN-48601');

  const order = { id: id1, email: 'Buyer@Example.com', providerReference: 'pi_live_1', placedDate: '2026-12-20', status: 'processing' };
  await d1SaveOrder(d1, order);
  assert.deepEqual(await d1GetOrder(d1, id1), order);
  assert.deepEqual(await d1FindOrderByProviderReference(d1, 'pi_live_1'), order);
  assert.equal(await d1FindOrderByProviderReference(d1, 'pi_none'), null);

  await d1SaveOrder(d1, { ...order, status: 'shipped' });
  assert.equal((await d1GetOrder(d1, id1)).status, 'shipped');
  assert.equal((await d1ListOrders(d1)).length, 1);

  await assert.rejects(() =>
    d1SaveOrder(d1, { id: id2, email: 'other@example.com', providerReference: 'pi_live_1', placedDate: '2026-12-20' })
  );
});
