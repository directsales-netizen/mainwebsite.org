# Auth and payments audit

Read-only review of `main` (Next.js 16.2.10, `next-auth` 5.0.0-beta.31). No application code was changed. No production login and no payment were attempted. This environment has no `.env` files and none of the auth, payment, or Redis variables below are set, so Stripe test mode was not exercised.

## Checklist

| Capability | Result | Why |
|---|---|---|
| Google sign-up | **Fail** | The button and the account-creation function exist. The button stays disabled until `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are both set. A new `CustomerAccount` is written only to process memory, so a serverless instance will not still have that user on the next request. |
| Google sign-in | **Fail** | Sign-in is the same OAuth path as sign-up. It can set `ptn_customer_session`, then the next instance cannot find the account and checkout returns “Please verify your email.” Whether the production Google client and redirect URI are registered is **unknown**. |
| Sign-out | **Fail** | Log Out clears `ptn_customer_session` only. The Auth.js session cookie is left in place, so the next “Continue with Google” can restore the session without showing Google again. |
| Checkout | **Fail** | `/checkout` renders. Direct card/PayPal/Paysafe payment is off on every fresh process because `inquiryOnlyMode` defaults to `true` and that setting is in memory. A valid cart returns 503 “Direct checkout is disabled.” |
| Payment confirmation | **Fail** | `/checkout/success` always says the payment succeeded and clears the cart. It does not read Stripe’s `redirect_status`. The order row is created later, only in process memory, from the webhook or capture handler. |
| Webhooks | **Fail** | Signature checks fail closed (good). Live endpoint registration is **unknown**. A verified event still cannot produce a durable order, and without Redis the pending-checkout record the webhook looks up is often already gone. |

## 1. Auth

**Library.** Customer Google sign-in is [Auth.js / NextAuth v5](https://authjs.dev) (`next-auth`), used only as the OAuth handshake. The app session is a separate HMAC cookie, `ptn_customer_session`, in `src/lib/customer/session.ts`. Admin login is a separate password system and does not use Google.

**Google provider.** `src/lib/auth/config.ts` adds `Google()` only when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are non-empty. `/login` and `/register` render “Continue with Google” through `src/components/auth/SocialLoginButtons.tsx`. When the vars are missing the link has no `href` and `aria-disabled="true"`. Apple and Microsoft use the same component and the same completion route.

**Env var names (values were not read).**

| Name | Used for |
|---|---|
| `GOOGLE_CLIENT_ID` | Google provider and the enabled/disabled button |
| `GOOGLE_CLIENT_SECRET` | Google provider and the enabled/disabled button |
| `SESSION_SECRET` | Signs `ptn_customer_session`. Required in production. Auth.js also accepts it if `AUTH_SECRET` is unset. |
| `AUTH_SECRET` | Auth.js signing secret only (`AUTH_SECRET`, otherwise `SESSION_SECRET`). The customer cookie does **not** read this name. |
| `AUTH_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | Not referenced. `trustHost: true` is set in code instead. |

Those Google names are referenced consistently (config + button gate). The secret names are not: setting only `AUTH_SECRET` lets the Google handshake run and then `signCustomerSession()` throws in production because it requires `SESSION_SECRET`.

**Routes.**

- Start: `GET /api/auth/signin/google?callbackUrl=...` (`src/app/api/auth/[...nextauth]/route.ts`).
- Google redirect URI (this is what Google Cloud Console must allow): `https://premiumtechnoir.org/api/auth/callback/google`.
- Local development: `http://localhost:3000/api/auth/callback/google`.
- After Auth.js has a session, the button’s `callbackUrl` is `/api/customer/auth/oauth-complete?provider=google` (optional `&from=`). That path is public in `src/proxy.ts`.
- JavaScript origin to register: `https://premiumtechnoir.org`.
- `www.premiumtechnoir.org` is permanently redirected to the apex host in `next.config.ts`. Start sign-in on the apex host so the redirect URI Google sees is the apex one. Any Vercel preview host needs its own redirect URI or Google returns `redirect_uri_mismatch`.

**New user.** `src/app/api/customer/auth/oauth-complete/route.ts` reads the Auth.js email and calls `findOrCreateVerifiedCustomerAccount` in `src/lib/customer/store.ts`. A first-time email gets an in-memory account with `emailVerified: true`, an empty `passwordHash`, and `authProvider` taken from the query string (it defaults to `google` and is not checked against the provider Auth.js actually used). It also calls in-memory `addCustomerRecord` and `findOrCreateLoyaltyMember`. An existing email is marked verified and the password hash is left as-is. The route never reads Google’s `email_verified` claim. The same function links Apple, Microsoft (`common` tenant), and magic-link emails onto one account by email address.

The store comment in `src/lib/globalStore.ts` states that this memory is per server instance and can disappear between two requests on Vercel. Redis is not used for customer accounts.

**Session.** Cookie `ptn_customer_session`, HMAC-SHA256 over a base64url payload (`sub` = email, 30-day `exp`), `httpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production`. Verification checks the signature and expiry only. It does not check that an account row still exists.

**Sign-out.** `LogoutButton` POSTs `/api/customer/auth/logout`, which expires `ptn_customer_session` and returns `{ ok: true }`. It does not clear Auth.js’s `authjs.session-token` (or `__Secure-authjs.session-token` in production).

**Errors.** A missing email redirects to `/login?error=oauth`. The login page does not read `error` and shows no message. There is no custom Auth.js error page. With both secrets unset, `GET /api/auth/signin/google` and `GET /api/auth/error` return HTTP 500, title “Server error”, with no stack trace and no secret names in the body.

**Protected routes.** `src/proxy.ts` is the Next.js 16 proxy (the production build lists “Proxy (Middleware)”). It gates `/account/*`, `/api/customer/*`, `/admin/*`, and `/api/admin/*`. Public customer exceptions include register, login, logout, verify-email, oauth-complete, and magic-link. `/account` also redirects in the layout. Unauthenticated `/account` returned 307 to `/login?from=%2Faccount`. Unauthenticated `/admin` returned 307 to `/admin/login?from=%2Fadmin`. `GET /api/admin/orders` and `GET /api/customer/addresses` returned 401. Checkout is open to guests unless `requireAccountForCheckout` is on (default `false`, also in memory). Admin API handlers additionally call `requireAdminSession` / role / OTP helpers. Invite accept is public and requires a one-time invite token.

## 2. Payments

**Processors.** Stripe (embedded Payment Element + a hosted Checkout Session for approved purchase inquiries), PayPal Orders v2, and Paysafe. All three are “off until configured.”

**What a customer can do today.** `src/lib/admin/settings.ts` defaults `inquiryOnlyMode` to `true`, and settings live in memory. `src/app/(storefront)/checkout/page.tsx` also forces that mode when no provider keys are set. The payment step becomes a purchase request. `POST /api/checkout/session` and `POST /api/checkout/paypal/order` return 503 “Direct checkout is disabled. Please submit a purchase inquiry instead.” Confirmed locally with a real catalog id.

**Checkout flow when inquiry mode is off and keys exist.**

1. Cart prices in the browser are display-only (`src/lib/cart`).
2. `prepareDirectCheckout` (`src/lib/checkout/prepareCheckout.ts`) rate-limits, requires a same-origin `Origin` or `Referer`, checks the IP blocklist, requires a shipping address, and refuses when orders are paused or inquiry-only.
3. `validateCartItems` loads each product with `getProductById` and prices the line from the catalog. The request body has no trusted price field.
4. Stripe: `POST /api/checkout/session` creates a PaymentIntent for `round(subtotal * 100)` USD and stashes that cart under the PaymentIntent id. The browser confirms with Stripe.js and `return_url` `/checkout/success`.
5. PayPal: `POST /api/checkout/paypal/order` creates an order for that same subtotal; `POST /api/checkout/paypal/capture` captures it server-to-server.
6. Paysafe: `POST /api/checkout/paysafe/start` stashes the cart, then `POST /api/checkout/paysafe/pay` pays and checks the amount.
7. Approved inquiries (`src/app/api/admin/purchase-inquiries/[id]/route.ts`) create a Stripe Checkout Session. Success URL `/checkout/success?session_id={CHECKOUT_SESSION_ID}`, cancel URL `/checkout/cancel`.

**Server-side amounts.** A local inquiry sent with a client price of `1` for product `1` stored `subtotal` 1449, the catalog price. Shipping is free. `taxRatePercent` (default 8.25) is stored on settings and shown in admin, and the summary says “Calculated at payment,” but the PaymentIntent and PayPal order charge the catalog subtotal only. `src/lib/paypal/orders.ts` says there is no tax engine. Paysafe compares the paid amount to the stashed subtotal and refuses a mismatch. Stripe and PayPal fulfillment do not re-read the captured amount before creating the order; the amount was set on the server when the payment object was created.

**Webhooks.**

| Endpoint | Verification | If unconfigured |
|---|---|---|
| `POST /api/webhooks/stripe` | `stripe.webhooks.constructEvent` with `STRIPE_WEBHOOK_SECRET`. Missing signature is 400. | 503 |
| `POST /api/webhooks/paypal` | PayPal `verify-webhook-signature`. Missing `PAYPAL_WEBHOOK_ID` fails closed (400). | 503 |
| `POST /api/webhooks/paysafe` | HMAC-SHA256 of the raw body vs `PAYSAFE_WEBHOOK_HMAC_KEY`, constant-time compare. | 503 |

Stripe handles `payment_intent.succeeded`, `checkout.session.completed`, and dispute events. PayPal handles capture completed/denied/refunded and disputes. Paysafe handles payment completed/failed and refunds. Idempotency keys go to Redis when configured, otherwise memory. The order itself is `createOrder` in `src/lib/chat/orders.ts`, which only pushes onto an in-memory array. Pending checkouts use Redis when `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` or `KV_REST_API_URL`/`KV_REST_API_TOKEN` are set. Customer accounts, orders, stock, and `inquiryOnlyMode` do not.

**Test vs live.** Stripe has no mode flag: `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` are live or test based on which keys are in the host. PayPal calls sandbox unless `PAYPAL_ENV=live`. Paysafe calls the test API unless `PAYSAFE_ENV=LIVE`.

**Failure and cancel.** A Stripe card error stays on `/checkout` and shows Stripe’s message. `/checkout/cancel` tells the customer nothing was charged and the cart remains. `/checkout/success` renders “Your payment was successful” for any visit, including one with no payment, and `ClearCartOnMount` empties the cart. Stripe appends `redirect_status` (`succeeded`, `processing`, or `failed`) to `return_url`; the page ignores it and looks only for its own `status=pending` (Paysafe). Fulfillment is not done from that page. A failed 3-D Secure return can clear the cart and show a thank-you while no order exists. A `processing` return is described as already successful.

## 3. What was run

| Check | Result |
|---|---|
| `npm ci` | Passed (Node 22.23.5). npm reported 40 existing dependency advisories. `npm audit fix` was not run. |
| `npx tsc --noEmit` | Passed. |
| `npm run build` | Passed. Build log shows the proxy is active. Upstash printed warnings that its URL and token are missing; the build still finished. |
| `npm run lint` | Failed: 7 errors, 3 warnings, in account banner, admin orders, admin security, visitor tracker, cart, and wishlist. None of these files were modified. |
| `npm test` | Failed. The script is `node --test tests/`, and Node 22 treats that directory as a module (`Cannot find module '/workspace/tests'`). The test file itself says it expects Node 23+. `node --experimental-strip-types --test tests/paysafe.test.mjs` passed 20/20, including webhook signature and amount-mismatch cases. |

Local `next start` on port 3456, no credentials:

- `/login` and `/register` returned 200. Google, Apple, and Microsoft buttons are disabled and do not link to `/api/auth/signin/google`.
- `/checkout` returned 200, “Your cart is empty.”
- `/checkout/success` returned 200 and the success copy above. `/checkout/cancel` returned 200.
- `/account` and `/admin` redirected to their login pages. Admin and customer APIs returned 401.
- Webhooks returned 503 JSON, not a stack trace.
- `POST /api/checkout/session` with `Origin: https://evil.example` returned 403 “Invalid request origin.”
- `POST /api/customer/auth/logout` returned `{ ok: true }`.
- `GET /api/customer/auth/oauth-complete` with no session redirected to `/login?error=oauth`.
- Response bodies did not contain key prefixes, private-key blocks, or the secret env names’ values.

## 4. Security findings

**Committed secret (path only).** `.claude/settings.json` contains an `ADMIN_PASSWORD_HASH` inside a shell allowlist command. Remove it from the repo and from git history, and rotate that admin password if it was ever a real password. `scripts/hash-password.mjs` is a generator and does not contain a hash. `.env*` is gitignored and no env file is present in this workspace.

**Webhook verification.** Present and fail-closed on all three providers. The gap is durability and unconfirmed live registration, not a missing signature check.

**Open redirect.** After a successful password login, `src/app/(storefront)/login/LoginForm.tsx` and `src/app/admin/login/page.tsx` call `router.push(from)` with the raw `from` query param. Next.js 16.2.10 resolves that against the current URL and, for another origin, performs `location.assign`. `from=https://evil.example` and `from=//evil.example` both leave the site. The proxy only puts a path into `from` for its own redirects; anyone can set the query param. The Google handoff is safer: `oauth-complete` keeps the redirect on the request origin and ignores a `from` that does not start with `/`. `//evil.example` still matches that check and becomes `https://<host>//evil.example`, which stays on the host. Reject a second slash and backslashes there too.

**CSRF.** Checkout POSTs require a same-origin `Origin` or `Referer` (confirmed). Session cookies are `SameSite=Lax` and `httpOnly`. Logout has no CSRF token; a cross-site POST should not send the Lax cookie. `oauth-complete` is a GET that issues the app session from whatever Auth.js session is already in the browser.

**Client prices.** Catalog lookup is the price source for inquiry, Stripe, PayPal, and Paysafe. A client-supplied price on the inquiry body was ignored.

**Admin routes.** The proxy plus per-handler session checks covered the admin API surface reviewed. Unauthenticated calls were redirected or 401. Invite accept is intentionally public and rejects a missing or unknown token.

**Other.** `Content-Security-Policy` includes `'unsafe-inline'` in `script-src` (called out in `next.config.ts` as temporary). `Permissions-Policy` is `payment=()`, which disables the Payment Request API, including for this origin. Apple Pay and Google Pay on the Express Checkout Element need that feature; card entry inside Stripe’s iframe can still load. Account linking does not require `email_verified` before treating the email as owned.

## What the owner has to configure and test herself

1. In Google Cloud Console, create an OAuth client (Web) and register redirect URI `https://premiumtechnoir.org/api/auth/callback/google` and origin `https://premiumtechnoir.org`. Add `http://localhost:3000/api/auth/callback/google` only for local testing. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the host’s env. Set `SESSION_SECRET` (long random). Set `AUTH_SECRET` as well if Auth.js should use a different secret; the app cookie still needs `SESSION_SECRET`.
2. Sign in with a real Google account on `https://premiumtechnoir.org/login`, confirm `/account` shows that email, sign out, confirm a later visit is logged out, and sign in again. Repeat after a new deployment so a different serverless instance handles the second request.
3. For card payments, put a **test** pair in `STRIPE_SECRET_KEY` (`sk_test_…`) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_test_…`). In Stripe, add the endpoint `https://premiumtechnoir.org/api/webhooks/stripe` for `payment_intent.succeeded` and `checkout.session.completed`, and set `STRIPE_WEBHOOK_SECRET` to that endpoint’s secret. Make one purchase with Stripe’s test card and confirm the order still exists on a later request. Do this only after accounts, orders, and `inquiryOnlyMode` are stored durably and inquiry mode is off. This audit did not have test keys and did not charge anything.
4. PayPal, if used: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, and `PAYPAL_WEBHOOK_ID`. Leave `PAYPAL_ENV` unset for sandbox. Register `https://premiumtechnoir.org/api/webhooks/paypal`. Run one sandbox payment.
5. Paysafe, if used: `PAYSAFE_API_KEY_USERNAME`, `PAYSAFE_API_KEY_PASSWORD`, `NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY`, `PAYSAFE_WEBHOOK_HMAC_KEY`. Leave `PAYSAFE_ENV` unset for TEST. Register `https://premiumtechnoir.org/api/webhooks/paysafe`.
6. Redis, for pending checkouts and webhook idempotency across instances: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the `KV_REST_API_*` pair). Redis does not fix accounts, orders, stock, or the inquiry-mode flag.
7. Email, if confirmation mail should send: `RESEND_API_KEY` and `RESEND_FROM_EMAIL`.

## Prioritized fixes

1. **Persist customer accounts, orders, stock changes, and business settings** (including `inquiryOnlyMode`) in a database or Redis. Until that exists, Google sign-up and a successful charge do not leave a reliable account or order. Pending-checkout Redis does not cover `createOrder`.
2. **Keep direct checkout off in production until (1) is done**, then set `inquiryOnlyMode` to false in that durable store and run the Stripe test purchase above. The in-memory default is `true`, so an admin toggle in the dashboard does not survive the next instance.
3. **Sign out of Auth.js as well as `ptn_customer_session`.** Clear `authjs.session-token` / `__Secure-authjs.session-token`, or call Auth.js sign-out, from the customer logout route.
4. **Stop treating `/checkout/success` as proof of payment.** Branch on Stripe `redirect_status`. Clear the cart only after `succeeded`. For `processing`, use the pending copy. For `failed`, leave the cart and send the customer back to checkout. Prefer showing an order id only after the webhook has written a durable order.
5. **Close the login open redirect** on the customer and admin login forms: allow only a same-site path with a single leading `/`, and reject `//`, `/\`, and absolute URLs. Apply the same tighter check in `oauth-complete`.
6. **Require a verified email before creating or linking an account.** Read the provider `email_verified` signal in `oauth-complete`, and set `authProvider` from the Auth.js account, not from the query string.
7. **Compare the captured Stripe and PayPal amount (and currency) to the stashed subtotal** before `fulfillPendingCheckout`, the way Paysafe already does.
8. **Either charge tax or change the checkout copy.** `taxRatePercent` is not applied. The summary currently says tax is calculated at payment.
9. **If Apple Pay / Google Pay should appear,** change `Permissions-Policy` from `payment=()` to allow `payment` on this origin. Confirm with a wallet in Stripe test mode.
10. **Remove the committed `ADMIN_PASSWORD_HASH`** from `.claude/settings.json` and rotate that password.
11. **Point `npm test` at `tests/paysafe.test.mjs`** (and strip types on Node 22) so the script matches this runtime. Show `?error=oauth` on the login page.
