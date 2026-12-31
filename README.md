# Premium TechNoir

## PayPal monthly memberships

Intro, Business, and Complete can be offered as monthly memberships. Create these in the PayPal business account before setting the Worker variables. Leave the variables empty to keep the Subscribe button hidden.

1. Open the PayPal Developer Dashboard and create an app. Copy the client ID into `PAYPAL_CLIENT_ID` and the secret into `PAYPAL_CLIENT_SECRET`.
2. Create one catalog product for AI assistant memberships.
3. Create three monthly plans on that product: Intro at $49, Business at $79, and Complete at $99. Copy each plan ID into `PAYPAL_PLAN_INTRO`, `PAYPAL_PLAN_BUSINESS`, and `PAYPAL_PLAN_COMPLETE`.
4. Add a webhook for subscription activated, cancelled, and payment-failed events, pointing at `/api/webhooks/paypal`. Copy the webhook ID into `PAYPAL_WEBHOOK_ID`.
5. Set `PAYPAL_ENV=live` only for the live PayPal account. Use `sandbox` while testing.

The one-time package prices and the PayPal invoice or Zelle request flow stay unchanged.
