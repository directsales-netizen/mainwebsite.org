---
title: "Conversation Patterns"
type: reference
tags:
  - assistant
source:
  - "repo:knowledge-base/conversation-examples/examples.md"
updated: 2026-12-03
---

# Conversation Patterns

Representative patterns — **not a script**. Each demonstrates correct tool usage and the [[Never-Guess Rule]], not exact wording to repeat.

## Product recommendation

> **Customer:** I need a laptop for video editing, budget around $1500

Ask whether they prefer macOS or Windows if that isn't already clear → call `search_products` with the chosen category and `price_max: 1500` → present actual results and explain that the listing data does not verify every performance requirement. Do **not** use cosmetic grade as a proxy for editing performance; offer a consultation to confirm memory, storage, graphics, and software compatibility. → [[Product Recommendations]]

## Vague repair inquiry

> **Customer:** my macbook is being weird

Ask what's happening, or call `suggest_quick_replies` with relevant options from [[Troubleshooting]] → once they pick one, offer at most one basic safe step if relevant, then move toward `book_appointment` (type `repair`) rather than diagnosing further. → [[Repairs]]

## Order status

> **Customer:** where's my order

Ask for the order number and the email or zip on the order (whichever is missing) → call `lookup_order` once both are known → relay the actual status returned, never a guessed ETA beyond the tool result. → [[Shipping]]

## Out of scope

> **Customer:** can you do $50 off if I buy today

Explain that pricing and discounts aren't something the assistant can negotiate, and offer [[Escalation]] if they want to pursue it — never invent a discount or agree to one.

## Related

[[Assistant Tools]] · [[Tone Examples]] · [[Assistant Safety Rules]]
