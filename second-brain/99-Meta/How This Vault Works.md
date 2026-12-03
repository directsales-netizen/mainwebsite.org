---
title: "How This Vault Works"
type: meta
tags:
  - meta
source:
  - "repo:second-brain"
updated: 2026-12-03
---

# How This Vault Works

## What this is

A distilled second brain for the **business knowledge** in the `mainwebsite.org` repository — company, brand, products, services, policies, support, assistant rules, and growth. It is written for the Obsidian graph: one idea per note, densely cross-linked, so relationships are visible rather than buried in long documents.

## What it is not

Not a copy of the repo. Engineering and process documentation — component guidelines, motion system, design-system implementation, sprint plans, agent instructions — is deliberately excluded. See [[Source Map]] for what was and wasn't ingested.

## Conventions

**Frontmatter** on every note:

```yaml
type: entity | concept | value | audience | product-category | grade | service | policy | process | reference | map | meta
tags: [domain, domain/subdomain]
source: [repo file the note was distilled from]
updated: YYYY-MM-DD
```

**Folders** are stable domains; **tags** and **links** do the real organising. Wikilinks resolve by note name regardless of folder, so `[[Warranty]]` works from anywhere.

**Maps of content** (`type: map`) are the hubs: [[Home]], [[Core Values]], [[Brand Identity]], [[Product Catalog]], [[Services]], [[Policies]], [[Customer Support]], [[TechNoir Assistant]], [[Content Strategy]], [[Growth]].

**Callouts** carry weight:
- `> [!warning]` — a rule that protects the customer or the business
- `> [!important]` — a distinction people get wrong
- `> [!note]` — a source conflict; check [[Open Questions]]

## Keeping it current

These notes are distilled from repo files, and the repo is the source of truth. When a source file changes, update the note and its `updated` date. Two categories are deliberately **not** recorded here because they go stale: live inventory/pricing (always from the catalog) and contact details (always from admin Business Settings) — see [[Never-Guess Rule]] and [[Customer Support]].

## Related

[[Home]] · [[Source Map]] · [[Open Questions]]
