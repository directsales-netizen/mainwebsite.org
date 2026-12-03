---
title: "Assistant Tools"
type: reference
tags:
  - assistant
  - assistant/technical
source:
  - "repo:docs/CHAT_ASSISTANT_ARCHITECTURE.md"
updated: 2026-12-03
---

# Assistant Tools

Five tools, executed in a streaming tool-use loop (max 6 round trips per turn).

| Tool | Purpose | See |
|---|---|---|
| `search_products` | Live catalog search by category and price range | [[Product Recommendations]], [[Product Catalog]] |
| `lookup_order` | Order status by order number + email or zip | [[Conversation Patterns]] |
| `book_appointment` | Repair, consultation, or callback | [[Appointments]] |
| `suggest_quick_replies` | Offer up to 4 relevant chips | [[Troubleshooting]] |
| `escalate_to_human` | Hand off to a specialist | [[Escalation]] |

## Why tools rather than memory

Each tool call hits the same underlying data layer the storefront and admin dashboard use, so what the assistant tells a customer stays consistent with what staff see. That consistency is the mechanical enforcement of [[Never-Guess Rule]] — the assistant cannot state inventory or order facts it did not retrieve.

## Related

[[Assistant Architecture]] · [[Assistant Capabilities]] · [[TechNoir Assistant]]
