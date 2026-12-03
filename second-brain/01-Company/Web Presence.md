---
title: "Web Presence"
type: reference
tags:
  - company
  - company/core
source:
  - "repo:src/app"
  - "repo:vercel.json"
updated: 2026-12-03
---

# Web Presence

**Domain:** premiumtechnoir.org

The platform is a Next.js application with two surfaces: a public storefront and a gated admin dashboard. Route map distilled from `src/app/`.

## Storefront

**Commerce** — home · `/shop` · `/collections/[slug]` · `/cart` · `/checkout` (with `/success` and `/cancel`) → [[Product Catalog]], [[Customer Experience Standards]]

**Accounts** — `/login` · `/register` · `/account` with `/orders/[id]` (plus invoice and receipt), `/addresses`, `/purchase-inquiries` → [[Returns]], [[Trade-Ins]]

**Support hub** — `/support` with `/contact`, `/shipping`, `/returns`, `/warranty` → these are the live pages that [[FAQ]], [[Shipping]], [[Returns]], and [[Warranty]] are sourced from, and they win over any repo doc that disagrees

**Policy pages** — `/privacy` · `/terms` · `/returns-policy` · `/warranty-policy` · `/accessibility` → [[Policies]], [[Privacy & Security]], [[Accessibility]]

**Brand** — `/about` · `/sustainability` · `/blog` · `/careers` · `/partnerships` → [[Sustainability Program]], [[Content Strategy]], [[Audience - Small Businesses]]

The `/sustainability` page is where the [[Condition Grading]] breakdown is published for customers, per [[FAQ]].

## Admin dashboard

Orders (with invoice, packing slip, shipping label) · inventory · customers · users · appointments ([[Appointments]]) · chatbot review including a live view ([[TechNoir Assistant]]) · purchase inquiries · requests · rewards · content · fraud · security · sessions · logs · **visitor analytics** ([[Analytics & Measurement]]) · settings including credentials.

> [!important] Business Settings lives here.
> Support email, phone, hours, and the shipping-origin address are edited in admin settings and injected into the assistant at request time — they are deliberately not stored in any file. See [[Customer Support]] and [[Never-Guess Rule]].

## What this route map tells us

The admin surface is substantially built — inventory, rewards, fraud, sessions, and visitor analytics all have routes. That is further along than the phase status in the planning documents claims. See [[Open Questions]].

## Related

[[Premium TechNoir]] · [[Growth Phases]] · [[Customer Experience Standards]] · [[Policies]]
