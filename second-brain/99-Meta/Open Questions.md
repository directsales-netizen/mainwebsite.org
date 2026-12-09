---
title: "Open Questions"
type: meta
tags:
  - meta
  - meta/conflict
source:
  - "repo:docs/VOLUME_1_COMPANY_FOUNDATION.md"
  - "repo:knowledge-base/support/"
updated: 2026-12-09
---

# Open Questions

Contradictions and gaps found while distilling the repo. **Nothing here is invented** — each item is a place where two source files disagree, or where the source defers to a system outside the repo. Resolve these at the source, then update the linked notes.

## 1. Warranty duration — sources disagree

| Source | States |
|---|---|
| `knowledge-base/support/warranty.md`, `knowledge-base/support/faq.md` (mirrors the live site) | **Minimum 30-day** warranty on every device; some listings longer |
| `docs/VOLUME_1_COMPANY_FOUNDATION.md` | MacBooks/iMacs/laptops **1 year**; iPads/tablets **1 year**; iPhones/smartphones **90 days**; accessories **30 days** |

This is the most consequential conflict in the vault — it is a customer-facing promise stated two different ways. The customer-facing files mirror the live site, so [[Warranty]] quotes the 30-day minimum. **Someone needs to decide which is real** and align the other file.

Affects: [[Warranty]] · [[iPhones]] · [[FAQ]] · [[Extended Warranty]]

## 2. Return postage — sources disagree

| Source | States |
|---|---|
| `knowledge-base/support/shipping-returns.md` | A **prepaid** return label is emailed after starting a return |
| `docs/VOLUME_1_COMPANY_FOUNDATION.md` | Return shipping **paid by customer**, free only for defective items |

Affects: [[Returns]]

## 3. Shipping speed and options — sources disagree

| Source | States |
|---|---|
| `knowledge-base/support/shipping-returns.md` | Processing 1–2 business days, delivery 3–7 business days, ships from Austin, TX |
| `docs/VOLUME_1_COMPANY_FOUNDATION.md` | Standard 5–7 business days; expedited 2–3 for a fee; free shipping over $500; customer chooses UPS/FedEx/USPS |

Free-shipping threshold and expedited options appear in only one source, so it's unclear whether they exist yet.

Affects: [[Shipping]]

## 4. Which core-values list is canonical

The brand-authority file lists **integrity, transparency, sustainability, community, customer success**. The Development Bible lists **sustainability, integrity, innovation, value, community**. [[Core Values]] presents the union of all seven, which is a reasonable reading but not a decision anyone actually made.

Affects: [[Core Values]] and the seven value notes

## 5. Planning documents are behind the code

`PRD.md` and `docs/VOLUME_1_COMPANY_FOUNDATION.md` both give a **Q3 2026** launch target and mark "Phase 2: Website & Storefront" as current, with the admin dashboard, inventory system, customer accounts, and loyalty program placed in later phases. (As of this vault's last update, Q3 2026 has already passed.)

The route tree contradicts the phase ordering directly. `src/app/` already contains admin routes for inventory, orders, customers, rewards, fraud, sessions, security, and visitor analytics, plus full customer accounts and checkout — i.e. work the documents place in phases 3 through 6. **The planning documents are behind the code.** See [[Web Presence]].

Affects: [[Growth Phases]] · [[Web Presence]]

## 6. Infrastructure now reported to include Cloudflare, unconfirmed scope

The site is now reported to be behind Cloudflare, but not independently verified from this vault, and whether that means DNS, CDN/proxy, or both wasn't confirmed. Everything in [[Web Presence]] about the route tree and the www→root redirect was read from `next.config.ts`/`src/app/` and is still accurate as *application* behavior, but anything assumed to run through Vercel alone at the network layer — domain-ownership verification for Stripe Apple Pay or Google Merchant Center, TLS/HSTS headers, DNS-based checks — should be re-confirmed against the current setup before being relied on.

Affects: [[Privacy & Security]] · [[Web Presence]]

## 7. Deliberate gaps (not problems)

- **Contact details** — email, phone, hours, address live in admin Business Settings, not in any file, by design. See [[Customer Support]].
- **Inventory, specs, prices** — live catalog only. See [[Never-Guess Rule]].
- **Recycling program availability** — sources say "where currently available" without specifying where. See [[Recycling]].

## Related

[[Source Map]] · [[How This Vault Works]] · [[Policies]]
