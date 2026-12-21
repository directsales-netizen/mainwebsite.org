# Website Structure — premiumtechnoir.org

Source of truth: this repository. See [REPOSITORY_MAP.md](./REPOSITORY_MAP.md) for how the
other repositories relate to it.

## Route tree

Public storefront — `src/app/(storefront)/`, wrapped by [`layout.tsx`](../src/app/(storefront)/layout.tsx)
(nav, footer, chat, cart/wishlist providers, static brand backdrop):

```
/                         home (hero, featured products, services overview, testimonials, newsletter)
/shop                     catalog with filters, sort, pagination
/collections, /collections/[slug]
/search                   inventory search (noindex for result pages)
/services                 service catalogue            ← new
/repairs                  repair process + request CTA ← new
/faq                      full FAQ + FAQPage JSON-LD    ← new
/support                  help hub (featured FAQs)
  /support/contact        contact + request form (?type= pre-selects request type)
  /support/shipping  /support/returns  /support/warranty
/about  /sustainability  /partnerships  /careers  /blog
/privacy  /terms  /returns-policy  /warranty-policy  /accessibility
/cart  /checkout  /checkout/success  /checkout/cancel
/login  /register
/account  /account/addresses  /account/orders  /account/orders/[id]{,/invoice,/receipt}
/account/purchase-inquiries
not-found                 branded 404 (root + storefront)  ← new
/sitemap.xml  /robots.txt                                   ← new
```

Admin — `src/app/admin/` (separate layout, never affected by maintenance mode): dashboard
plus appointments, chatbot (+ live), content, customers, fraud, inventory, logs, orders
(+ invoice, packing slip, shipping label), purchase inquiries, requests, rewards, security,
sessions, settings (+ credentials vault), users, visitor analytics.

API — `src/app/api/`: `admin/*` (44 handlers), `customer/*` (12, incl. wishlist),
`checkout/*` (6: Stripe session, PayPal order/capture, Paysafe start/pay, inquiry),
`webhooks/{stripe,paypal,paysafe}`, `chat`, `chat/live`, `contact`, `visitor/track`, `auth/[...nextauth]`.

## Security boundaries

- [`src/proxy.ts`](../src/proxy.ts) gates `/admin/*`, `/api/admin/*`, `/account/*`, `/api/customer/*`
  (signed session cookies, revocation registry, IP allow-list). Route handlers re-check
  as defense in depth: `requireCustomerSession` (customer), and `requireAdminSession` /
  `requireAdminOrAboveSession` / `requireEditorOrAboveSession` / `requireRoleSession` (admin roles).
- Client IP for rate limits always comes from `getRequestIp()` in
  [`src/lib/admin/visitorIntel.ts`](../src/lib/admin/visitorIntel.ts) (`cf-connecting-ip` first).
- Webhooks verify provider signatures before any state change.
- `robots.ts` disallows admin, API, account, cart, checkout, login, register and search results.

## Component hierarchy (storefront)

```
RootLayout (src/app/layout.tsx — fonts, metadataBase, OG/Twitter defaults)
└─ StorefrontLayout
   ├─ AnimatedStoryboardBackdrop  static brand artwork (+ CursorSparkParticles: white glow, attracted to cursor)
   ├─ Navigation / MobileMenu      NAV_LINKS in src/types/navigation.ts
   ├─ PageTransition → page
   │    Home: Hero (HeroShaderBackground, HeroParticles: white glow attracted to cursor) → FeaturedProducts → ServicesOverview → …
   ├─ Footer                      Logo lockup — the only visible "Premium TechNoir" title block
   ├─ ChatWidget                  AI assistant (src/lib/chat/)
   └─ VisitorTracker
```

Motion primitives live in `src/components/animations/` (Framer Motion for reveals, GSAP
ScrollTrigger for scrubbed/pinned/parallax — see `MOTION_SYSTEM.md`). Every animated piece
checks `useReducedMotion()`.

Visual identity rules enforced in code:
- Background artwork is static: [`AnimatedStoryboardBackdrop.tsx`](../src/components/sections/AnimatedStoryboardBackdrop.tsx).
- White glow particles pull toward the cursor: [`CursorSparkParticles.tsx`](../src/components/animations/CursorSparkParticles.tsx)
  (site-wide) and [`HeroParticles.tsx`](../src/components/sections/HeroParticles.tsx) (hero).
- The artwork's built-in wordmark is covered by the backdrop's bottom gradient; the title
  is shown in the footer lockup.

## Shared modules (`src/lib/`)

| Module | Role |
|---|---|
| `api.ts`, `realInventory.ts`, `collections.ts`, `filters.ts` | Catalog, stock (Redis-backed), listing filters |
| `checkout/`, `stripe/`, `paypal/`, `paysafe/` | Checkout preparation, providers, fulfillment, idempotent webhook processing |
| `customer/` | Sessions, wishlist (Redis), account data |
| `admin/` | Admin auth, sessions, settings, visitor intel, rewards, requests |
| `chat/` | Assistant, tools (orders, appointments), bundled knowledge base |
| `redis.ts`, `durable/`, `globalStore.ts` | Durable storage + explicit memory fallback |
| `faq.ts`, `services.ts`, `site.ts` | Content for FAQ/Services/Repairs, canonical site URL |

## Key data flows

1. **Checkout:** `/checkout` → `api/checkout/session` (embedded Stripe PaymentIntent) / `api/stripe/checkout` (hosted Checkout, catalog prices only, test keys only) / `paypal/order` / `paysafe/pay` →
   pending checkout stored in Redis → provider webhook (`api/webhooks/*` or `api/stripe/webhook`) verifies signature →
   `fulfillPendingCheckout` creates the order and decrements stock (idempotent via `processedEvents`).
   Approved custom quotes are separate: `/pay` → `api/stripe/payment-link` uses the quote amount on file, never a shop price.
2. **Repair / contact request:** `/repairs` → `/support/contact?type=warranty_repair` →
   `api/contact` (rate-limited by IP) → admin **Requests**.
3. **Assistant:** `ChatWidget` → `api/chat` → `generateAssistantReply` (system prompt + bundled
   knowledge base + tools for products, orders, appointments).
4. **Wishlist:** `WishlistContext` → `api/customer/wishlist` (session-scoped, Redis hash per customer).

## Environment variable names (never commit values)

Core: `SESSION_SECRET`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`,
`ADMIN_ROLE`, `ADMIN_PHONE_NUMBER`.
Storage: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`, `KV_REST_API_TOKEN`).
Payments: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
`PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV`, `PAYPAL_WEBHOOK_ID`, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`,
`PAYSAFE_ENV`, `PAYSAFE_API_BASE_URL`, `PAYSAFE_ACCOUNT_ID`, `PAYSAFE_API_KEY_USERNAME`,
`PAYSAFE_API_KEY_PASSWORD`, `PAYSAFE_WEBHOOK_HMAC_KEY`, `NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY`.
Auth providers: `GOOGLE_CLIENT_ID/SECRET`, `APPLE_CLIENT_ID/SECRET`, `MICROSOFT_CLIENT_ID/SECRET`,
`MICROSOFT_TENANT_ID`, `WEBAUTHN_ORIGIN`, `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME`.
Messaging/AI: `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `VONAGE_API_KEY`,
`VONAGE_API_SECRET`, `VONAGE_BRAND_NAME`.
Analytics/ops: `IPINFO_TOKEN`, `VISITOR_ANALYTICS_STORE_IP`, `VERCEL_DEPLOY_HOOK_URL`.
`VERCEL` (set by the platform) gates Vercel Web Analytics in the root layout; it is absent on
Cloudflare, so the Vercel script never loads there. First-party `VisitorTracker` runs on both.
Scripts only: `PTN_ADMIN_EMAIL`, `PTN_ADMIN_PASSWORD`, `PTN_CLI_BASE_URL`.

## Build, test, deploy

```
npm ci
npm run lint        # eslint
npx tsc --noEmit    # typecheck
npm test            # node --test tests/*.mjs
npm run build       # prebuild bundles knowledge-base/ → next build
npm run preview     # OpenNext Cloudflare build + local Workers preview
npm run deploy      # OpenNext build + deploy to the Worker in wrangler.jsonc — production; owner only
```

`wrangler.jsonc` is marked *PROPOSED / NOT APPLIED* and targets the live Worker
`premium-technoir-storefront-preview`. Deploying this branch would **not** reproduce the live
launch gate (that lives on `live-20261208`). Vercel deploys from `vercel.json` if connected.
