# Premium TechNoir + ClearBloom Aquatics

Project notes for agents and engineers working in this repository.

## Stack

- Next.js 16 App Router, React 19, TypeScript (strict)
- Tailwind CSS, Framer Motion, GSAP + ScrollTrigger (TechNoir motion only)
- Admin and customer sessions signed with `SESSION_SECRET`
- Catalog, cart, checkout, orders, and admin reused across both stores
- Persistence: Upstash Redis when configured, Cloudflare D1 on the Worker path, in-memory fallback in local `next dev` only
- Payments: Stripe, PayPal, Paysafe — existing safety gates stay in place

## Run, build, test

```bash
npm install
npm run dev          # http://localhost:3000
npx tsc --noEmit     # typecheck
npm run lint
npm test
npm run build
```

ClearBloom is served at `/clearbloom` on the same app. TechNoir remains at `/`.

## Folder layout

- `src/app/(storefront)/` — TechNoir pages
- `src/app/clearbloom/` — ClearBloom landing, store, product, search, cart, checkout
- `src/app/admin/(dashboard)/` — shared admin, including ClearBloom views
- `src/app/api/` — checkout, admin, customer, and ClearBloom delivery APIs
- `src/components/clearbloom/` — ClearBloom UI and aquatic motion
- `src/lib/clearbloom/` — sample catalog, ZIP allow-list, fulfillment rules
- `src/lib/api.ts` — shared catalog
- `src/lib/cart/CartContext.tsx` — shared cart, separate storage keys per store
- `src/lib/chat/orders.ts` — shared orders
- `src/types/store.ts` — `technoir` | `clearbloom`
- `tests/` — Node test runner

## Store tag

Every product and order can carry `store: 'technoir' | 'clearbloom'`.

- Missing tags resolve to `technoir`, so existing TechNoir rows stay on the original store.
- `getProducts()` defaults to `store: 'technoir'`. ClearBloom pages pass `store: 'clearbloom'`.
- TechNoir cart uses `localStorage` key `ptn_cart`. ClearBloom uses `cb_cart`.
- Checkout and inquiry validation reject items from the other store.
- New ClearBloom orders use a `CB-` id prefix. TechNoir orders keep `PTN-`.
- Admin inventory at `/admin/inventory` lists TechNoir products only.
- Admin orders at `/admin/orders` can filter by store.

## Delivery ZIP config

Local delivery is limited to Hialeah and Miami-area ZIPs.

- Built-in default list: `src/lib/clearbloom/deliveryZips.ts`
- Override with env var `CLEARBLOOM_LOCAL_DELIVERY_ZIPS` as a comma-separated list of 5-digit ZIPs
- Public read/validate endpoints: `GET` and `POST /api/clearbloom/delivery`
- Checkout and purchase-request routes re-validate the ZIP on the server

Live fish that ship must use `shippingOption: 'live-overnight'`. Local delivery does not require that option.

## Admin and shipping routes

All of these sit behind the existing admin session gate in `src/proxy.ts`.

- `/admin/login` — admin sign-in
- `/admin/orders` — orders, filterable by store
- `/admin/clearbloom` — ClearBloom product management
- `/admin/clearbloom/shipping` — shipping and delivery dashboard (pending, out for delivery, shipped, delivered) with status updates
- `/admin/inventory` — TechNoir inventory

## Env var names only

Do not commit values.

Existing names the app already uses include:

- `SESSION_SECRET`
- `AUTH_SECRET`
- `NEXT_PUBLIC_SITE_URL`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD_HASH`
- `ADMIN_ROLE`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_LIVE_CHECKOUT_ENABLED`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_ENV`
- `PAYPAL_WEBHOOK_ID`
- `NEXT_PUBLIC_PAYPAL_CLIENT_ID`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `KV_REST_API_URL`
- `KV_REST_API_TOKEN`

ClearBloom-specific:

- `CLEARBLOOM_LOCAL_DELIVERY_ZIPS`

## ClearBloom design tokens

Scoped under `.cb-root` in `src/app/clearbloom/clearbloom.css`. These do not replace TechNoir tokens.

- Background: `#07140F`
- Elevated: `#0E241C`
- Surface: `#123026`
- Text: `#F3FBF6`
- Muted: `#C5DDD0`
- Accent: `#7DFFB3`
- Accent ink: `#062016`
- Warning: `#FFE08A`
- Danger: `#FFB4A8`

Aquatic motion (waves, bubbles, plant sway, scroll reveals, page transitions) is transform/opacity only, capped for mobile, and fully disabled under `prefers-reduced-motion`.

## Sample data and incomplete work

Still sample or incomplete:

- All ClearBloom catalog rows in `src/lib/clearbloom/catalog.ts` are SAMPLE placeholders with price `0` and no real photos
- SAMPLE ClearBloom orders `CB-SAMPLE-1001` … `CB-SAMPLE-1004` exist so the owner dashboard is not empty
- SAMPLE listings cannot be purchased; checkout refuses them until real prices are added
- Real photos, prices, livestock notes, and policy copy still need to come from the catalog team
- Direct card payment stays behind the existing inquiry-only / storage / key gates; this draft does not enable real charges
- Catalog product records created in admin still follow the existing in-memory/Redis catalog behavior
- ClearBloom does not add analytics, trackers, or third-party scripts
- This work is a review draft: do not merge, deploy, or change DNS from this branch
