import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  AI_WEBSITE_PACKAGES,
  catalogPriceUsd,
  planRequestHref,
} from '../src/lib/aiWebsites/packages.ts';
import { AI_WEBSITES_EN, AI_WEBSITES_ES } from '../src/lib/aiWebsites/content.ts';
import { isPlanOption, planPriceUsd } from '../src/lib/purchases/plans.ts';
import { createManualPurchase } from '../src/lib/purchases/store.ts';

test('AI and website packages keep the published names and exact USD prices', () => {
  const expected = [
    ['Intro', 199],
    ['Business', 349],
    ['Complete', 500],
    ['One-Page Website', 299],
    ['Three-Page Website', 499],
    ['Five-Page Bilingual Website', 699],
    ['Starter Bundle', 498],
    ['Growth Bundle', 848],
    ['Full Bundle', 1199],
  ];
  assert.equal(AI_WEBSITE_PACKAGES.length, 9);
  for (const [name, price] of expected) {
    assert.equal(catalogPriceUsd(name), price);
    assert.equal(planPriceUsd(name), price);
    assert.equal(isPlanOption(name), true);
  }
  assert.equal(299 + 199, 498);
  assert.equal(499 + 349, 848);
  assert.equal(699 + 500, 1199);
});

test('request links preselect the package name and catalog price', () => {
  assert.equal(planRequestHref('Intro'), '/pay?plan=Intro&amount=199');
  assert.equal(planRequestHref('Full Bundle', 'es'), '/pay?plan=Full+Bundle&amount=1199&lang=es');
});

test('English and Spanish pages keep the source offer and omit invented claims', () => {
  assert.equal(AI_WEBSITES_EN.packages.length, 9);
  assert.equal(AI_WEBSITES_ES.packages.length, 9);
  assert.match(AI_WEBSITES_EN.intro, /Hialeah business offering bilingual service/);
  assert.match(AI_WEBSITES_ES.intro, /negocio de Hialeah/);
  assert.equal(AI_WEBSITES_EN.requestCta, 'Request this');
  assert.equal(AI_WEBSITES_ES.requestCta, 'Solicitar');
  const combined = JSON.stringify({ en: AI_WEBSITES_EN, es: AI_WEBSITES_ES });
  assert.equal(/testimonial|Daniela|Miranda/i.test(combined), false);
  assert.match(combined, /No guarantee of sales/);
  assert.match(combined, /Premium TechNoir LLC/);
  assert.match(combined, /954-356-7968/);
  assert.match(combined, /directsales@premiumtechnoir\.org/);
});

test('AI website routes, nav, and footer links exist', () => {
  assert.equal(existsSync(new URL('../src/app/(storefront)/services/ai-websites/page.tsx', import.meta.url)), true);
  assert.equal(existsSync(new URL('../src/app/(storefront)/es/services/ai-websites/page.tsx', import.meta.url)), true);
  const nav = readFileSync(new URL('../src/types/navigation.ts', import.meta.url), 'utf8');
  const footer = readFileSync(new URL('../src/components/Footer.tsx', import.meta.url), 'utf8');
  const sitemap = readFileSync(new URL('../src/app/sitemap.ts', import.meta.url), 'utf8');
  assert.match(nav, /AI Setup & Websites/);
  assert.match(nav, /\/services\/ai-websites/);
  assert.match(footer, /AI Setup & Websites/);
  assert.match(footer, /IA y Sitios Web/);
  assert.match(sitemap, /\/services\/ai-websites/);
  assert.match(sitemap, /\/es\/services\/ai-websites/);
});

test('package request pages reuse the manual plan form with no card fields', () => {
  const page = readFileSync(new URL('../src/components/ai-websites/AiWebsitesPage.tsx', import.meta.url), 'utf8');
  const membership = readFileSync(new URL('../src/components/ai-websites/MembershipPlans.tsx', import.meta.url), 'utf8');
  const form = readFileSync(new URL('../src/app/(storefront)/pay/RequestPlanForm.tsx', import.meta.url), 'utf8');
  assert.match(page, /MembershipPlans/);
  assert.match(membership, /planRequestHref/);
  assert.match(membership, /copy\.requestCta/);
  assert.match(membership, /Pay once/);
  assert.match(membership, /Monthly membership/);
  assert.equal(/stripe|card number|cvc|credit card/i.test(page + form), false);
  assert.match(form, /amount: amountLocked \? String\(selectedPrice\) : amount/);
  assert.match(form, /id="plan-amount"/);
});

test('fixed-price package requests store the catalog name and price as pending payment', async () => {
  const created = await createManualPurchase({
    name: 'Package Buyer',
    businessName: 'Package Co',
    email: 'package-buyer@example.test',
    phone: '786-555-0100',
    plan: 'Complete',
    amountCents: 50000,
    paymentMethod: 'paypal_invoice',
  });
  assert.equal(created.plan, 'Complete');
  assert.equal(created.amountCents, 50000);
  assert.match(created.id, /^PTN-\d{4}-\d{4}$/);
  assert.equal(created.status, 'pending payment');
});
