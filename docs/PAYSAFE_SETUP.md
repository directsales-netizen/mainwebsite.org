# Paysafe card payments — setup

Card payments use **Paysafe Checkout**, Paysafe's hosted payment window. The
card is charged and verified by the server through the Paysafe Payments API.
Card numbers never reach this site.

A merchant ID by itself does **not** enable online payments. The site needs
Payments API credentials from the Paysafe Business Portal. The **TEST**
environment and the **LIVE** environment each have their own account and keys.

## 1. Settings the site needs

| Setting | Secret? | Where it comes from |
|---|---|---|
| `PAYSAFE_ENV` | no | `TEST` while testing. `LIVE` only after go-live (step 5). |
| `PAYSAFE_API_KEY_USERNAME` | **yes** | Business Portal → API key (the **private, server-to-server** key): username |
| `PAYSAFE_API_KEY_PASSWORD` | **yes** | Same key: password |
| `NEXT_PUBLIC_PAYSAFE_PUBLIC_KEY` | no (public by design) | Business Portal → **single-use token / public** API key, as Base64 of `username:password` |
| `PAYSAFE_ACCOUNT_ID` | no | Business Portal → your USD card **account number**. Needed only if one key serves several accounts. |
| `PAYSAFE_WEBHOOK_HMAC_KEY` | **yes** | The HMAC key for the webhook you register in step 3 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | **yes** (token) | Free Upstash Redis database. Required on Netlify or Vercel, so payments are never lost or fulfilled twice. |

Never put the private key or the HMAC key in a `NEXT_PUBLIC_` variable, in
chat, in email, or in git. `.env*` files are already ignored by git.

## 2. Get TEST credentials

1. Sign up for a Paysafe test account at
   https://developer.paysafe.com/en/paysafe-portal-sign-up/
2. Sign in to the **test** Business Portal (https://merchant.test.paysafe.com/).
   Open the API key settings and copy:
   - the private (server-to-server) API key username and password;
   - the single-use token (public) key;
   - the account number.
3. If you need another currency or payment method, ask Paysafe Integration Support.

## 3. Register the webhook

In the Business Portal, add the webhook URL
`https://<your-site>/api/webhooks/paysafe` for these events:

- `PAYMENT_COMPLETED`
- `PAYMENT_FAILED`
- `REFUND_COMPLETED`

Copy the webhook's HMAC key into `PAYSAFE_WEBHOOK_HMAC_KEY`. If the portal
doesn't show an HMAC key, ask Paysafe Integration Support for it. A local
`localhost` site cannot receive webhooks; test them on a Netlify deploy preview.

## 4. Enter the settings

- **On your computer:** add the settings to `.env.local` in the project folder
  with a text editor, then restart `npm run dev`.
- **On Netlify:** go to Site configuration → Environment variables. Add each
  setting and mark the secret ones as secret. Use TEST values for deploy
  previews.
- **In the site admin:** go to Settings and turn **Inquiry-only mode off**.
  Otherwise checkout only collects purchase requests and never takes payment.

## 5. Test, then go live

1. Run the automated checks with `npm test`.
2. Make a TEST purchase. Paysafe's simulator decides the result from the amount
   charged:
   - amounts of $1.00 or more are approved;
   - $0.05 is declined by the bank (`3009`);
   - $0.11 is declined for insufficient funds (`3022`).

   Test card: `4900 8800 0000 0008` (US Visa debit), any future expiry date,
   any CVV.
3. Check that one order appears in the admin dashboard. Also check that the
   webhook shows `fulfilled` or `already_fulfilled` in the logs.
4. Go live only after Paysafe approves your **production** account. Then:
   - replace every key with its production key;
   - set `PAYSAFE_ENV=LIVE`;
   - register the webhook again in the production portal.

## Known limits

- **Refunds:** issued in the Paysafe Business Portal. The admin refund button
  shows a message pointing there. The `REFUND_COMPLETED` webhook logs the
  refund to the activity feed.
- **Before live payments:** orders and business settings must also be stored
  in Redis. They are currently held in server memory.
