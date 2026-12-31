import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MEMBERSHIP_TIERS,
  membershipBillingReady,
  publicMembershipConfig,
  tierIdForPlanId,
} from '../src/lib/memberships/plans.ts';
import { saveMembershipSubscription, getMembershipSubscription, updateMembershipStatus } from '../src/lib/memberships/store.ts';
import { catalogPriceUsd } from '../src/lib/aiWebsites/packages.ts';

test('monthly memberships are Intro $49, Business $79, and Complete $99', () => {
  assert.deepEqual(
    MEMBERSHIP_TIERS.map((tier) => [tier.name, tier.monthlyUsd, tier.planEnv]),
    [
      ['Intro', 49, 'PAYPAL_PLAN_INTRO'],
      ['Business', 79, 'PAYPAL_PLAN_BUSINESS'],
      ['Complete', 99, 'PAYPAL_PLAN_COMPLETE'],
    ]
  );
  assert.equal(catalogPriceUsd('Intro'), 199);
  assert.equal(catalogPriceUsd('Business'), 349);
  assert.equal(catalogPriceUsd('Complete'), 500);
});

test('Subscribe stays unavailable until the PayPal client ID and plan ID are set', () => {
  const empty = publicMembershipConfig({});
  assert.equal(empty.clientId, null);
  assert.equal(empty.tiers.every((tier) => tier.planId === null), true);
  assert.equal(membershipBillingReady('intro', {}), false);

  const configured = {
    PAYPAL_CLIENT_ID: 'client-test',
    PAYPAL_PLAN_INTRO: 'P-INTRO',
    PAYPAL_PLAN_BUSINESS: 'P-BUSINESS',
    PAYPAL_PLAN_COMPLETE: 'P-COMPLETE',
  };
  assert.equal(membershipBillingReady('business', configured), true);
  assert.equal(tierIdForPlanId('P-COMPLETE', configured), 'complete');
  assert.equal(tierIdForPlanId('P-OTHER', configured), null);
});

test('monthly cards show the invoice fallback when PayPal plan IDs are unset', () => {
  const source = readFileSync(new URL('../src/components/ai-websites/MembershipPlans.tsx', import.meta.url), 'utf8');
  assert.match(source, /Monthly billing coming soon — request via invoice/);
  assert.match(source, /intent: 'subscription'/);
  assert.match(source, /vault: true/);
  assert.match(source, /useState<BillingMode>\('once'\)/);
  assert.equal(/stripe/i.test(source), false);
});

test('an approved membership is stored and webhook status updates stay on that record', async () => {
  const saved = await saveMembershipSubscription({
    id: 'I-TESTMEMBER1',
    tier: 'intro',
    email: 'member@example.test',
    status: 'active',
    requestId: 'REQ-00099',
    createdAt: '2026-12-31T00:00:00.000Z',
    updatedAt: '2026-12-31T00:00:00.000Z',
  });
  assert.equal(saved.status, 'active');
  const failed = await updateMembershipStatus('I-TESTMEMBER1', 'payment_failed');
  assert.equal(failed?.status, 'payment_failed');
  const cancelled = await updateMembershipStatus('I-TESTMEMBER1', 'cancelled');
  assert.equal(cancelled?.status, 'cancelled');
  assert.equal((await getMembershipSubscription('I-TESTMEMBER1'))?.email, 'member@example.test');
});

test('approval records the subscription in the requests inbox and the README explains PayPal setup', () => {
  const route = readFileSync(new URL('../src/app/api/subscriptions/approve/route.ts', import.meta.url), 'utf8');
  const webhook = readFileSync(new URL('../src/app/api/webhooks/paypal/route.ts', import.meta.url), 'utf8');
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.match(route, /createVisitorRequest/);
  assert.match(route, /kind: 'membership'/);
  assert.match(route, /PayPal subscription ID/);
  assert.match(webhook, /BILLING\.SUBSCRIPTION\.ACTIVATED/);
  assert.match(webhook, /BILLING\.SUBSCRIPTION\.CANCELLED/);
  assert.match(webhook, /BILLING\.SUBSCRIPTION\.PAYMENT\.FAILED/);
  assert.match(webhook, /PAYMENT\.SALE\.COMPLETED/);
  assert.match(readme, /PAYPAL_PLAN_INTRO/);
  assert.match(readme, /\$49/);
  assert.match(readme, /\$79/);
  assert.match(readme, /\$99/);
});
