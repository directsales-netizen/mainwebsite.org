import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAQ_CATEGORIES, FEATURED_FAQS, faqJsonLd } from '../src/lib/faq.ts';
import { REPAIR_REQUEST_HREF, REPAIR_STEPS, SERVICE_OFFERINGS } from '../src/lib/services.ts';

const allFaqs = FAQ_CATEGORIES.flatMap((category) => category.items);

test('faq: questions are unique and non-empty', () => {
  const questions = allFaqs.map((item) => item.question);
  assert.equal(new Set(questions).size, questions.length);
  for (const item of allFaqs) {
    assert.ok(item.question.trim().length > 0);
    assert.ok(item.answer.trim().length > 0);
  }
});

test('faq: category ids are unique, URL-safe anchors', () => {
  const ids = FAQ_CATEGORIES.map((category) => category.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
});

test('faq: internal links are site-relative', () => {
  for (const item of allFaqs) {
    if (item.link) assert.match(item.link.href, /^\/(?!\/)/, item.link.href);
  }
});

test('faq: JSON-LD lists every question as a FAQPage', () => {
  const data = faqJsonLd();
  assert.equal(data['@type'], 'FAQPage');
  assert.equal(data.mainEntity.length, allFaqs.length);
  assert.equal(data.mainEntity[0]['@type'], 'Question');
  assert.equal(data.mainEntity[0].acceptedAnswer['@type'], 'Answer');
});

test('faq: support page has featured questions to show', () => {
  assert.ok(FEATURED_FAQS.length >= 3);
});

test('services: ids are unique and links are site-relative', () => {
  const ids = SERVICE_OFFERINGS.map((service) => service.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const service of SERVICE_OFFERINGS) assert.match(service.href, /^\/(?!\/)/);
  assert.ok(REPAIR_STEPS.length >= 3);
  assert.equal(REPAIR_REQUEST_HREF, '/support/contact?type=warranty_repair');
});
