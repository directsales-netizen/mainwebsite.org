---
title: "Assistant Architecture"
type: reference
tags:
  - assistant
  - assistant/technical
source:
  - "repo:docs/CHAT_ASSISTANT_ARCHITECTURE.md"
updated: 2026-12-03
---

# Assistant Architecture

*Technical context for how the [[TechNoir Assistant]] is actually built. Business-relevant consequences are flagged below.*

- **Model:** a real Anthropic Messages API call, with automatic server-side fallback to a second model if a request is declined by safety classifiers.
- **System prompt:** built from the brand/master instruction and assistant specs — [[Brand Voice]], [[Condition Grading]], [[Policies]], safety rules, escalation triggers.
- **Tools:** five Claude tool calls — see [[Assistant Tools]].
- **State:** the server is stateless. The client resends the full transcript each turn, so in-progress slot filling ("what's your order number?" → "PTN-48213") is re-derived from the conversation itself.
- **Voice I/O:** browser-native speech recognition and synthesis, behind a swappable contract. Support varies by browser; the mic button feature-detects and hides itself gracefully where unsupported — expected behavior, not a bug.
- **Streaming:** NDJSON over POST rather than SSE, so a customer can interrupt (barge-in) mid-response.

## Business-relevant failure modes

> [!important] The assistant fails **open to a human**, never to an error.
> If the API key is missing, or a safety classifier declines a request, the conversation escalates to a specialist with a friendly message. See [[Escalation]].

## Known limits

No real file-content analysis (attachment only) · no calendar/date parsing for [[Appointments]] (free-text window, human confirms) · no cross-session chat history · mic is muted while the assistant speaks rather than true echo cancellation.

## Related

[[Assistant Capabilities]] · [[Key Business Decisions]] · [[Value - Innovation]]
