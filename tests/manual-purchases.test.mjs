import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { dollarsToCents } from '../src/lib/money.ts';
import {
  PAYMENT_INSTRUCTION,
  formatPurchaseReference,
  isPlanOption,
  isPreferredPaymentMethod,
  paymentInstructionsNote,
  planPriceUsd,
} from '../src/lib/purchases/plans.ts';
import { expectedAmountMinor } from '../src/lib/checkout/paidAmount.ts';
import {
  createManualPurchase,
  d1GetManualPurchase,
  d1ListManualPurchases,
  d1SaveManualPurchase,
  ensureManualPurchaseSchema,
  listManualPurchases,
  markManualPurchaseInvoiceSent,
  updateManualPurchaseStatus,
} from '../src/lib/purchases/store.ts';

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

test('quote cents reject client-looking amounts that are not a clean currency value', () => {
  assert.equal(dollarsToCents('4800.00'), 480000);
  assert.equal(dollarsToCents('0.50'), 50);
  assert.equal(dollarsToCents('19.99'), 1999);
  assert.equal(dollarsToCents(19.99), 1999);
  assert.equal(dollarsToCents('19.999'), null);
  assert.equal(dollarsToCents(19.999), null);
  assert.equal(dollarsToCents('0.49'), null);
  assert.equal(dollarsToCents('-10'), null);
  assert.equal(dollarsToCents('1000000.01'), null);
  assert.equal(dollarsToCents(''), null);
  assert.equal(expectedAmountMinor(1999 / 100), 1999);
});

test('plan request accepts only known plans and PayPal invoice or Zelle', () => {
  assert.equal(isPlanOption('Purchase card'), true);
  assert.equal(isPlanOption('Intro'), true);
  assert.equal(isPlanOption('Full Bundle'), true);
  assert.equal(isPlanOption('Stripe checkout'), false);
  assert.equal(planPriceUsd('Intro'), 199);
  assert.equal(planPriceUsd('Starter Bundle'), 498);
  assert.equal(planPriceUsd('Purchase card'), null);
  assert.equal(isPreferredPaymentMethod('paypal_invoice'), true);
  assert.equal(isPreferredPaymentMethod('zelle'), true);
  assert.equal(isPreferredPaymentMethod('card'), false);
});

test('payment instructions note is empty unless PAYMENT_INSTRUCTIONS_NOTE is set', () => {
  assert.equal(paymentInstructionsNote(undefined), '');
  assert.equal(paymentInstructionsNote(''), '');
  assert.equal(paymentInstructionsNote('  Call the office  '), 'Call the office');
});

test('Stripe checkout code paths and env vars are gone from the storefront', () => {
  assert.equal(existsSync(new URL('../src/lib/stripe', import.meta.url)), false);
  assert.equal(existsSync(new URL('../src/app/api/stripe', import.meta.url)), false);
  assert.equal(existsSync(new URL('../src/app/api/webhooks/stripe', import.meta.url)), false);
  const payPage = readFileSync(new URL('../src/app/(storefront)/pay/page.tsx', import.meta.url), 'utf8');
  const payForm = readFileSync(new URL('../src/app/(storefront)/pay/RequestPlanForm.tsx', import.meta.url), 'utf8');
  const thanks = readFileSync(new URL('../src/app/(storefront)/pay/thanks/page.tsx', import.meta.url), 'utf8');
  const buyNow = readFileSync(new URL('../src/components/shop/BuyNowButton.tsx', import.meta.url), 'utf8');
  assert.match(payForm, /Request this plan/);
  assert.match(payForm, /PAYMENT_METHOD_LABELS/);
  const planLabels = readFileSync(new URL('../src/lib/purchases/plans.ts', import.meta.url), 'utf8');
  assert.match(planLabels, /PayPal invoice/);
  assert.match(planLabels, /Zelle/);
  assert.equal(/stripe/i.test(payPage + payForm + buyNow), false);
  assert.match(thanks, /PAYMENT_INSTRUCTION/);
  assert.match(planLabels, /You'll receive a formal PayPal invoice from Premium TechNoir LLC for this request/);
  assert.match(planLabels, /Please pay only through that invoice \(or Zelle if we confirm it with you\), quoting your reference number/);
  assert.match(planLabels, /Work starts after payment/);
  assert.equal(PAYMENT_INSTRUCTION.includes('http'), false);
  assert.equal(/zelle\.com|paypal\.me|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(thanks + planLabels), false);
  const envExample = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
  assert.equal(envExample.includes('STRIPE_'), false);
  assert.match(envExample, /PAYMENT_INSTRUCTIONS_NOTE=/);
  const accountInquiries = readFileSync(new URL('../src/app/(storefront)/account/purchase-inquiries/page.tsx', import.meta.url), 'utf8');
  const adminInquiries = readFileSync(new URL('../src/app/admin/(dashboard)/purchase-inquiries/PurchaseInquiriesClient.tsx', import.meta.url), 'utf8');
  assert.equal(/stripeCheckoutUrl|Complete Payment/.test(accountInquiries + adminInquiries), false);
  assert.match(accountInquiries, /Request this plan/);
});

test('manual purchases persist in D1 as pending payment and list newest first', async () => {
  const db = createSqliteD1();
  const older = {
    id: 'PUR-OLD0001',
    name: 'Older Buyer',
    businessName: 'Older Co',
    email: 'older@example.test',
    phone: '305-555-0101',
    plan: 'Other',
    amountCents: 2500,
    paymentMethod: 'zelle',
    status: 'pending payment',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const newer = {
    ...older,
    id: 'PUR-NEW0001',
    name: 'Newer Buyer',
    email: 'newer@example.test',
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
  };
  await d1SaveManualPurchase(db, older);
  await d1SaveManualPurchase(db, newer);
  const listed = await d1ListManualPurchases(db);
  assert.equal(listed[0].id, 'PUR-NEW0001');
  assert.equal(listed[0].status, 'pending payment');
  assert.equal(listed[1].id, 'PUR-OLD0001');
  assert.equal((await d1GetManualPurchase(db, 'PUR-NEW0001'))?.email, 'newer@example.test');
});

test('plan requests get a yearly PTN reference and store the package amount', async () => {
  assert.equal(formatPurchaseReference(2027, 1), 'PTN-2027-0001');
  const first = await createManualPurchase({
    name: 'Unit Buyer',
    businessName: 'Unit Co',
    email: 'unit-buyer@example.test',
    phone: '305-555-0199',
    plan: 'Invoice and net terms',
    amountCents: 125000,
    paymentMethod: 'paypal_invoice',
  });
  const second = await createManualPurchase({
    name: 'Second Buyer',
    businessName: 'Second Co',
    email: 'second-buyer@example.test',
    phone: '305-555-0188',
    plan: 'Purchase card',
    amountCents: 480050,
    paymentMethod: 'zelle',
  });
  assert.match(first.id, /^PTN-\d{4}-\d{4}$/);
  assert.match(second.id, /^PTN-\d{4}-\d{4}$/);
  assert.notEqual(first.id, second.id);
  assert.equal(first.plan, 'Invoice and net terms');
  assert.equal(first.amountCents, 125000);
  assert.equal(first.status, 'pending payment');
  const listed = await listManualPurchases();
  assert.equal(listed.some((purchase) => purchase.id === first.id && purchase.amountCents === 125000), true);
});

test('D1 allocates the next purchase reference for the year', async () => {
  const db = createSqliteD1();
  await ensureManualPurchaseSchema(db);
  const sql = `INSERT INTO purchase_reference_counters (year, next_value) VALUES (?, 1)
    ON CONFLICT(year) DO UPDATE SET next_value = next_value + 1
    RETURNING next_value`;
  const first = await db.prepare(sql).bind(2027).first();
  const second = await db.prepare(sql).bind(2027).first();
  assert.equal(first.next_value, 1);
  assert.equal(second.next_value, 2);
  assert.equal(formatPurchaseReference(2027, second.next_value), 'PTN-2027-0002');
});

test('admin marks invoice sent, then paid, and stores the PayPal invoice number and timestamps', async () => {
  const created = await createManualPurchase({
    name: 'Invoice Buyer',
    businessName: 'Invoice Co',
    email: 'invoice-buyer@example.test',
    phone: '305-555-0177',
    plan: 'Invoice and net terms',
    amountCents: 9900,
    paymentMethod: 'paypal_invoice',
  });
  const tooSoon = await updateManualPurchaseStatus(created.id, 'paid');
  assert.equal(tooSoon?.status, 'pending payment');
  const invoiced = await markManualPurchaseInvoiceSent(created.id, 'INV-1001');
  assert.equal(invoiced?.status, 'invoice sent');
  assert.equal(invoiced?.paypalInvoiceNumber, 'INV-1001');
  assert.equal(typeof invoiced?.invoiceSentAt, 'string');
  const paid = await updateManualPurchaseStatus(created.id, 'paid');
  assert.equal(paid?.status, 'paid');
  assert.equal(typeof paid?.paidAt, 'string');
  assert.equal(paid?.updatedAt, paid?.paidAt);
  assert.equal(paid?.paypalInvoiceNumber, 'INV-1001');
});

test('admin can cancel a pending purchase and the timestamp is stored', async () => {
  const created = await createManualPurchase({
    name: 'Cancel Buyer',
    businessName: 'Cancel Co',
    email: 'cancel-buyer@example.test',
    phone: '305-555-0166',
    plan: 'Other',
    amountCents: 2500,
    paymentMethod: 'zelle',
  });
  const cancelled = await updateManualPurchaseStatus(created.id, 'cancelled');
  assert.equal(cancelled?.status, 'cancelled');
  assert.equal(typeof cancelled?.cancelledAt, 'string');
});

test('public storefront pages do not display a personal owner name', () => {
  const pages = [
    '../src/app/(storefront)/about/page.tsx',
    '../src/app/(storefront)/contact/page.tsx',
    '../src/app/(storefront)/pay/page.tsx',
    '../src/app/(storefront)/pay/thanks/page.tsx',
    '../src/lib/aiWebsites/content.ts',
    '../src/components/Footer.tsx',
    '../src/app/layout.tsx',
    '../src/lib/procurement/company.ts',
  ];
  for (const page of pages) {
    const source = readFileSync(new URL(page, import.meta.url), 'utf8');
    assert.equal(/Daniela|Miranda|Fabiana Diaz/.test(source), false);
    assert.match(source, /Premium TechNoir/);
  }
});
