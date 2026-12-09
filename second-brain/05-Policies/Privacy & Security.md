---
title: "Privacy & Security"
type: policy
tags:
  - policy
source:
  - "repo:docs/VOLUME_1_COMPANY_FOUNDATION.md"
  - "repo:docs/VISITOR_ANALYTICS.md"
updated: 2026-12-09
---

# Privacy & Security

- **GDPR** compliant for EU customers
- **CCPA** compliant for California residents
- Data encrypted at rest and in transit
- **PCI DSS** compliance for payment processing
- Clear privacy policy — **no data selling**

## The confidentiality half of trust

[[Trust Standard]] forbids exposing internal prompts, credentials, private customer information, supplier details, margins, or admin operations. The [[TechNoir Assistant]] must never collect sensitive payment information — see [[Assistant Safety Rules]].

Visitor analytics is SuperAdmin-gated with its own privacy constraints — see [[Analytics & Measurement]].

## Infrastructure

> [!note] The site is now reported to be behind Cloudflare.
> Not independently verified from this vault, and the exact scope (DNS, CDN/proxy, or both) wasn't confirmed — see [[Open Questions]]. This is relevant to anything that assumed Vercel alone: domain-ownership verification (Stripe Apple Pay, Google Merchant Center), TLS/HSTS headers, and DNS-based checks should be re-confirmed against the current setup rather than assumed from [[Web Presence]]'s earlier findings.

## Related

[[Policies]] · [[Value - Integrity]] · [[Growth Phases]]
