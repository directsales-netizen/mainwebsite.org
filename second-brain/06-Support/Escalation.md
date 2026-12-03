---
title: "Escalation"
type: process
tags:
  - support
  - assistant
source:
  - "repo:AI_ASSISTANT_SPECS.md"
  - "repo:knowledge-base/company/brand-guidelines.md"
updated: 2026-12-03
---

# Escalation

Hand off to a human specialist when:

- The customer is frustrated or angry
- A complex technical issue arises
- A warranty claim requires investigation → [[Warranty]]
- A payment or billing dispute occurs
- The customer explicitly asks for a human
- The issue is outside AI capability after 2–3 exchanges

## The deeper trigger

Beyond that list, escalation is the answer whenever current data cannot support a reliable answer. Admitting uncertainty and connecting the customer to a specialist is **always preferred to a guess** — see [[Never-Guess Rule]] and [[Value - Customer Success]].

Escalation also covers everything the assistant structurally can't do: price negotiation ([[Product Recommendations]]), trade-in valuation ([[Trade-Ins]]), and policy exceptions ([[Policies]]).

## How it sounds

> "This sounds like it might need a closer look from our team. Let me connect you with a specialist who can help — they'll be with you in just a moment."

## Mechanism

The `escalate_to_human` tool — see [[Assistant Tools]]. The assistant also escalates automatically on a missing API key or a safety refusal, rather than erroring — see [[Assistant Architecture]].

## Related

[[Customer Support]] · [[Assistant Safety Rules]] · [[Tone Examples]]
