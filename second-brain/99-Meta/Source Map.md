---
title: "Source Map"
type: meta
tags:
  - meta
source:
  - "repo:knowledge-base"
  - "repo:docs"
  - "repo:*.md"
updated: 2026-12-03
---

# Source Map

Which repository files each part of this vault was distilled from.

## Ingested

| Vault area | Repo source |
|---|---|
| [[Premium TechNoir]], [[Mission]], [[Vision]], [[Core Values]], [[Target Audiences]], [[Growth Phases]], [[Key Business Decisions]] | `docs/VOLUME_1_COMPANY_FOUNDATION.md` |
| [[Core Values]], [[Trust Standard]], [[Motto]], [[Services]], [[TechNoir Assistant]] | `knowledge-base/company/brand-guidelines.md` |
| [[Mission]] | `knowledge-base/company/mission.md` |
| [[Customer Support]] (contact handling) | `knowledge-base/company/contact.md` |
| [[Product Catalog]] and all six category notes, [[Condition Grading]], grade notes | `knowledge-base/products/*.md` |
| [[Product Recommendations]] | `knowledge-base/sales/recommendations.md` |
| [[Repairs]], [[Appointments]] | `knowledge-base/services/repairs.md` |
| [[Trade-Ins]] | `knowledge-base/services/trade-ins.md` |
| [[Warranty]], [[Extended Warranty]] | `knowledge-base/support/warranty.md` |
| [[Returns]], [[Shipping]] | `knowledge-base/support/shipping-returns.md` |
| [[FAQ]] | `knowledge-base/support/faq.md` |
| [[Troubleshooting]] | `knowledge-base/support/troubleshooting.md` |
| [[Conversation Patterns]] | `knowledge-base/conversation-examples/examples.md` |
| [[Assistant Capabilities]], [[Assistant Safety Rules]], [[Escalation]], [[Tone Examples]] | `AI_ASSISTANT_SPECS.md` |
| [[Assistant Architecture]], [[Assistant Tools]] | `docs/CHAT_ASSISTANT_ARCHITECTURE.md` |
| [[Content Strategy]], [[Content Pillars]], [[Platform Strategy]], [[Campaign Calendar]], [[Packaging & Unboxing]], [[Sustainability Messaging]] | `CONTENT_STRATEGY.md` |
| [[Growth Phases]], [[Success Metrics]], [[Accessibility]] | `PRD.md`, `ROADMAP.md` |
| [[Visual Identity]], [[Color Palette]], [[Typography]], [[Logo]] | `VISUAL_BRAND_GUIDELINES.md`, `DESIGN_SYSTEM.md`, `TYPOGRAPHY.md` |
| [[Analytics & Measurement]], [[Privacy & Security]] | `docs/VISITOR_ANALYTICS.md` |
| [[Web Presence]] | `src/app/` route tree |

## Deliberately not ingested

Engineering and process material, which is not business knowledge and would dilute the graph:

`AGENTS.md` · `COMPONENT_GUIDELINES.md` · `MOTION_SYSTEM.md` · `DESIGN_SYSTEM_IMPLEMENTATION.md` · `QUICK_REFERENCE.md` · `BIBLE.md` / `BIBLE_STATUS.md` / `README_BIBLE.md` (navigation and status tracking) · `ROADMAP.md` sprint breakdowns · `docs/VOLUME_2_CLAUDE_MASTER_INSTRUCTION.md` · `docs/VOLUME_4_PROMPT_LIBRARY.md` · `docs/CUSTOMER_ACCOUNTS_CHECKOUT.md` · the rest of the `src/` tree.

Visual specifications were summarised to their brand-level facts only — the full type scale, spacing grid, shadow scale, and component states stay in the repo.

## Related

[[How This Vault Works]] · [[Open Questions]] · [[Home]]
