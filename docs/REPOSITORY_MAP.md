# Repository Map — DirectSales Netizen websites

Inventory taken 2026-12-13 from fresh clones of every repository listed below. Every
finding cites `repo:path`. Decisions: **Host** (this repo), **Integrated** (code ported
into this repo), **Service** (kept separate, linked by API), **Separate site**,
**Left out**.

## Summary

| Repository | Visibility | Default branch / latest commit | Stack | Deploy | Decision |
|---|---|---|---|---|---|
| `mainwebsite.org` | public | `main` @ `e5ec791` (2026-12-11) | Next.js 16 App Router, React 19, TypeScript, Tailwind | Vercel (`vercel.json`) + Cloudflare Workers via OpenNext (`wrangler.jsonc`, `open-next.config.ts`) | **Host** |
| `git-github.com-your-org-your-repo` | public | `main` @ `5d70d3b` (2026-12-11) | Same app as the host (same `package.json` name), separate history | Cloudflare Workers (`wrangler.jsonc`) | **Integrated** (Workers fixes + wishlist API); otherwise superseded |
| `premiumtechnoir` | private | `main` @ `7df0488` (2026-07-12) | Next.js Pages Router, plain JS | none committed | **Left out** — superseded |
| `premium-technoir` | public | `main` @ `33c702c` (2026-07-24) | Next.js, shadcn demo components | Vercel (`vercel.json`) | **Left out** — different product |
| `gv-shipping` | private | `main` @ `83e09a2` (2026-12-03) | Python 3 stdlib + SQLite | Netlify static admin page only (`netlify.toml`) | **Service** — keep separate |
| `web` | private | — (empty repository, no commits) | — | — | **Left out** — nothing to inspect |

## Per-repository findings

### mainwebsite.org — host
- Already contains every storefront, account, checkout, admin and assistant feature found in
  the other repos except the items listed under *Integrated* below.
- Payments: Stripe (`src/lib/stripe/client.ts`), PayPal (`src/lib/paypal/client.ts`), Paysafe
  (`src/lib/paysafe/`, `docs/PAYSAFE_SETUP.md`). Webhooks: `src/app/api/webhooks/{stripe,paypal,paysafe}`.
- Durable storage: Upstash Redis (`src/lib/redis.ts`) with per-instance memory fallback.
- Auth: admin sessions + passkeys + OTP (`src/lib/admin/`), customer sessions + social login +
  magic link (`src/lib/customer/`, `src/lib/auth/`), gated by `src/proxy.ts`.
- Tests: `tests/*.test.mjs` (Node test runner, `npm test`).
- Branches: `live-20261208` is the branch behind the live Cloudflare Worker (adds a
  launch gate in `src/proxy.ts` that 404s admin/account/cart/checkout). Its Cloudflare build
  config and the removal of `.claude/settings.json` are integrated here; **the launch gate is
  not** (it stays a deployment-time decision on that branch).
- **Security:** `main` tracks `.claude/settings.json`, which contains a QA admin email and
  password hash (`mainwebsite.org:.claude/settings.json`, first added in `fd4a08e`). This PR
  untracks it; the value remains in public history and must be rotated.

### git-github.com-your-org-your-repo — integrated selectively
No common ancestor with `mainwebsite.org` (`git merge-base` is empty): a parallel copy of the
same app. 50 commits exist only here, but by file content only 18 files are absent from the
host. What was taken:
- `scripts/build-knowledge-base.mjs` + `src/lib/chat/knowledgeBase.generated.ts` (from `d8b4c08`):
  the assistant read `knowledge-base/` with `node:fs` at runtime, which returns nothing on Workers.
- `cf-connecting-ip` preference in `getRequestIp` (`src/lib/admin/visitorIntel.ts`, from `5d70d3b`).
- Wishlist API + accessibility fixes from branch `agent-missing-wishlist-api-2396` (`36d1f6c`).

Left out, with reasons:
- `src/middleware.ts` (rename of `proxy.ts` to the edge runtime): OpenNext builds the host's
  Node `proxy.ts` successfully (with an "experimental" warning) and the live Worker already
  runs it. Changing the auth gate's runtime is a follow-up, not part of this integration.
- `public/products/inventory-references/*` (13 images): referenced only by this repo's older
  `src/lib/realInventory.ts`; the host's inventory uses per-unit cards in `public/products/units/`.
- `src/lib/visitorCookie.ts`: works around a route-file export that the host does not have
  (host build passes without it).
- `.claude/settings.json`: **contains the same QA admin credential, still on this public
  repo's `main`.** Never copied.
- Branches `cloudflare-migration-and-order-storage` (merged as `5d70d3b`) and
  `feat/authorizenet-pnc-checkout` (Authorize.net — not adopted; host already has three
  payment providers; needs an owner decision).

### premiumtechnoir — left out (superseded)
16-file Pages Router site for premiumtechnoir.com (`premiumtechnoir:pages/index.js`,
`pages/api/chat.js`, `pages/api/analytics.js`, `components/ChatWidget.js`). Branch
`add-stripe-checkout` adds a basic Stripe Checkout (`pages/api/create-checkout-session.js`,
`lib/stripe.js`). Every capability is present in the host in a more complete form (Stripe +
webhooks, chat assistant, visitor analytics). No unique code worth porting.

### premium-technoir — left out (different product)
`package.json` name is `ai-automation-society-wave`; page copy is about an automation
community ("Learn from Practitioners", "Lead Intelligence Pipelines" in `premium-technoir:app/page.tsx`).
shadcn demo components (`components/ui/container-scroll-animation.tsx`, `sparkles.tsx`) would
add dependencies and a second design system. Tracks `.claude/settings.local.json` (no secrets
found by pattern scan). Ownership of this repo should be confirmed.

### gv-shipping — separate service
Python stdlib + SQLite fulfillment/shipping module (`gv-shipping:gv_shipping/api.py`, `orders.py`,
`carriers.py`, `rates.py`, `returns.py`). Its README states carriers are not implemented,
labels are sandbox-only, and the payment port is an interface. `netlify.toml` publishes only
`admin.html`; the API needs a host with persistent storage (`GV_DB`, `GV_HOST`, `PORT`).
Own tests pass (38/38, `python3 -m unittest`). Not a website feature: it should stay its own
service and be called over HTTP once deployed and authenticated. No integration code added.

### web — left out
Empty repository (no commits, no default branch).

## Duplicates and stale code observed
- Two live copies of the same storefront (`mainwebsite.org`, `git-github.com-your-org-your-repo`)
  with unrelated histories. Recommend archiving the latter after this PR lands.
- `wrangler.jsonc` declares `STOREFRONT_PUBLIC_BROWSE_ONLY`, `STOREFRONT_PREVIEW_ORDERS_PAUSED`,
  `STOREFRONT_SHOW_PRICES`; no source file in this repo reads them.
- `src/components/sections/NewsletterSignup.tsx` reports success without sending the email anywhere.
- Product cards have no product-detail route (no `/shop/[id]`), consistent with inquiry-only mode.
