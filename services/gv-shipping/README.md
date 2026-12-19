# GV Shipping & Fulfillment (standalone module)

Python 3 stdlib only + SQLite (schema is plain SQL; port to Postgres before multi-node production).
Run locally: `python3 -m gv_shipping.api` (admin UI at `/`). For a single-node PaaS deployment, bind the service to its assigned interface with `GV_HOST=0.0.0.0`; the platform must provide `PORT` and persistent storage for `GV_DB`. Tests: `python3 -W ignore -m unittest discover -s tests -t .`

Lifecycle: checkout (server reprice + shipping recalculation + stock hold) -> payment verified with provider ->
awaiting_fulfillment -> pick/pack -> shipment -> label (CEO-gate approval) -> dispatch (inventory consumed) -> tracking -> delivered.

## Not live / not verified
* USPS, UPS, FedEx, DHL adapters are declared but NOT implemented: they raise `carrier_not_configured`.
  Needed: see `required_credentials` in `GET /api/admin/carriers`, plus authenticated connectivity verification.
* Only `SandboxCarrier` issues labels; they are flagged `is_sandbox`, `valid_postage=0`, "NOT VALID POSTAGE".
* Customer rates come from the business `rate_table` (labeled `manual_rate_table`, estimates) until a live carrier is verified.
* Payment: `PaymentPort` interface only. Wire it to the real merchant provider. Tests use a fake.
  The provider adapter must return the verified local `order_id` with payment status and amount; the API rejects
  payment references that do not belong to the requested order. No real payment provider is configured.
* Email notifications: queued only; sending needs an approved `enable_notifications` approval and a provider.
* Address validation is structural, not carrier deliverability verification. Customs docs, manifests, return-label
  purchase, 4x6 label rendering and the customer tracking page UI are not built (tracking JSON API exists).
* Admin UI includes a database-backed storefront overview (catalog, stock, order pipeline, captured payments)
  and inventory CRUD. Store visits/page views/conversion analytics are unavailable because no traffic-event
  collection exists. Fulfillment/returns/shipping reports remain API-only. Browser rendering is not yet verified.
