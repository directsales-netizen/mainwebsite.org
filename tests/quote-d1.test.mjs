import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateQuoteInput,
  resolveQuoteHandlerMode,
  quoteStorageReady,
  quoteSubtotalCents,
  submitQuote,
} from '../src/lib/quote/quote.ts';
import { d1InsertQuoteRequest, d1ListQuoteRequests, buildQuoteReference } from '../src/lib/quote/d1Store.ts';

function createMockD1() {
  const rows = [];
  const executedSql = [];
  return {
    rows,
    executedSql,
    prepare(query) {
      let params = [];
      const stmt = {
        bind(...values) {
          params = values;
          return stmt;
        },
        async run() {
          executedSql.push(query);
          if (query.trim().startsWith('INSERT INTO quote_requests')) {
            rows.push({
              id: params[0],
              reference_id: params[1],
              name: params[2],
              email: params[3],
              phone: params[4],
              notes: params[5],
              items_json: params[6],
              subtotal_cents: params[7],
              message: params[8],
              source: params[9],
              status: params[10],
              created_at: params[11],
            });
          }
          return { success: true };
        },
        async first() {
          return rows[0] ?? null;
        },
        async all() {
          const limit = typeof params[0] === 'number' ? params[0] : rows.length;
          const sorted = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
          return { results: sorted };
        },
      };
      return stmt;
    },
  };
}

test('validateQuoteInput: accepts valid payload, merges duplicate items, and rejects honeypot/invalid payloads', () => {
  const ok = validateQuoteInput({
    name: '  Jane Doe  ',
    email: 'JANE@EXAMPLE.COM',
    phone: '305-555-0100',
    notes: 'Need delivery to Miami',
    items: [
      { productId: '1', quantity: 1 },
      { productId: '1', quantity: 2 },
    ],
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.name, 'Jane Doe');
    assert.equal(ok.value.email, 'jane@example.com');
    assert.deepEqual(ok.value.items, [{ productId: '1', quantity: 3 }]);
  }

  assert.equal(validateQuoteInput({ name: 'Bot', email: 'b@e.com', website: 'http://spam', items: [{ productId: '1', quantity: 1 }] }).ok, false);
  assert.equal(validateQuoteInput({ name: '', email: 'a@b.com', items: [{ productId: '1', quantity: 1 }] }).ok, false);
  assert.equal(validateQuoteInput({ name: 'A', email: 'bad-email', items: [{ productId: '1', quantity: 1 }] }).ok, false);
  assert.equal(validateQuoteInput({ name: 'A', email: 'a@b.com', items: [] }).ok, false);
  assert.equal(validateQuoteInput({ name: 'A', email: 'a@b.com', items: [{ productId: '1', quantity: 0 }] }).ok, false);

  const catalog = validateQuoteInput({
    name: 'Buyer',
    email: 'buyer@example.com',
    organization: 'Example Agency',
    items: [{ catalogItemId: 'laboratory-clinical', quantity: 25 }],
  });
  assert.equal(catalog.ok, true);
  if (catalog.ok) {
    assert.equal(catalog.value.organization, 'Example Agency');
    assert.deepEqual(catalog.value.items, [{ catalogItemId: 'laboratory-clinical', quantity: 25 }]);
  }
  assert.equal(validateQuoteInput({ name: 'A', email: 'a@b.com', items: [{ catalogItemId: 'not-real', quantity: 1 }] }).ok, false);
});

test('resolveQuoteHandlerMode: defaults to d1 when D1 is bound and falls back to stub when unbound', () => {
  assert.equal(resolveQuoteHandlerMode(undefined, { d1Available: true }), 'd1');
  assert.equal(resolveQuoteHandlerMode('', { d1Available: true }), 'd1');
  assert.equal(resolveQuoteHandlerMode(undefined, { d1Available: false }), 'stub');
  assert.equal(resolveQuoteHandlerMode('stub', { d1Available: true }), 'd1');
  assert.equal(resolveQuoteHandlerMode('request-queue', { d1Available: true }), 'request-queue');
  assert.equal(resolveQuoteHandlerMode('d1', { d1Available: false }), 'd1');
});

test('quoteStorageReady: enforces d1 binding for d1 mode and durable storage for request-queue in production', () => {
  assert.equal(quoteStorageReady('d1', { production: true, durableStorage: false, d1Available: true }), true);
  assert.equal(quoteStorageReady('d1', { production: true, durableStorage: true, d1Available: false }), false);
  assert.equal(quoteStorageReady('request-queue', { production: true, durableStorage: false }), false);
  assert.equal(quoteStorageReady('request-queue', { production: true, durableStorage: true }), true);
  assert.equal(quoteStorageReady('stub', { production: true, durableStorage: false }), false);
  assert.equal(quoteStorageReady('stub', { production: false, durableStorage: false }), true);
});

test('d1InsertQuoteRequest & submitQuote(d1): creates schema, stores quote durably, and returns stored: true', async () => {
  const db = createMockD1();
  const lines = [
    { productId: '1', title: 'MacBook Pro 14" M2', price: 1449, quantity: 2 },
    { productId: '2', title: 'iPhone 14 Pro', price: 649, quantity: 1, availabilityRequest: true },
  ];
  assert.equal(quoteSubtotalCents(lines), 354700);

  const result = await submitQuote(
    {
      mode: 'd1',
      storeInD1: (data) =>
        d1InsertQuoteRequest(db, data, {
          now: new Date('2026-12-20T20:00:00.000Z'),
          id: 'quote-uuid-1',
          reference: buildQuoteReference(new Date('2026-12-20T20:00:00.000Z'), 'ABC123'),
        }),
    },
    {
      name: 'Alex Rivera',
      email: 'client@example.com',
      phone: '305-555-0199',
      notes: 'Urgent quote',
      items: [
        { productId: '1', quantity: 2 },
        { productId: '2', quantity: 1 },
      ],
    },
    lines
  );

  assert.equal(result.mode, 'd1');
  assert.equal(result.stored, true);
  assert.equal(result.reference, 'QTE-20261220-ABC123');
  assert.ok(db.executedSql.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS quote_requests')));

  const listed = await d1ListQuoteRequests(db);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].reference, 'QTE-20261220-ABC123');
  assert.equal(listed[0].subtotalCents, 354700);
  assert.equal(listed[0].items.length, 2);
  assert.equal(listed[0].status, 'pending');
});

test('wrangler.jsonc binds BOOKING_DB D1 database and omits routes/workers_dev', () => {
  const raw = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(raw, /"binding":\s*"BOOKING_DB"/);
  assert.match(raw, /"database_id":\s*"878e2022-a9a7-44a7-9f7f-b9cc664fc399"/);
  assert.doesNotMatch(raw, /"routes"\s*:/);
  assert.doesNotMatch(raw, /"workers_dev"\s*:/);
});
