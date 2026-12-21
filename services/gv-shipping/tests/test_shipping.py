import hashlib
import hmac
import json

from gv_shipping import approvals, fulfillment, inventory, orders, rates, reports, returns, notifications
from gv_shipping.address import validate_address
from gv_shipping.carriers import with_retries
from gv_shipping.errors import (AppError, ApprovalRequired, CarrierError, CarrierNotConfigured, Conflict, Forbidden, Invalid)
from tests.helpers import ADDR, Base

PKG = {"weight_g": 600, "length_mm": 200, "width_mm": 100, "height_mm": 60}


class Addr(Base):
    def test_normalizes(self):
        a = validate_address(ADDR)
        self.assertEqual((a["country"], a["state"], a["city"]), ("US", "TX", "Austin"))

    def test_invalid(self):
        for bad in ({**ADDR, "postal": "ABC"}, {**ADDR, "state": "ZZ"}, {**ADDR, "country": "XX"}, {**ADDR, "line1": ""},
                    {**ADDR, "country": "KP"}):
            with self.assertRaises(Invalid):
                validate_address(bad, self.cfg.blocked_countries)

    def test_checkout_rejects_blocked_and_restricted(self):
        self.product(restricted_countries="ca")
        with self.assertRaises(Invalid):
            self.order(addr={**ADDR, "country": "CA", "state": "ON", "postal": "M5V 2T6"})
        with self.assertRaises(Invalid):
            self.order(addr={**ADDR, "country": "IR"})


class Rates(Base):
    def test_dimensional_weight_dominates(self):
        p = {"weight_g": 500, "length_mm": 500, "width_mm": 400, "height_mm": 300}   # 60000cm3 /5000 = 12kg
        self.assertEqual(rates.billable_weight_g(p, self.cfg), 12000)
        o = rates.quote(self.db, self.cfg, self.reg, [p], "US", 1000)
        self.assertEqual(o[0]["base_cents"], 1200)       # 12kg tier, not the 5kg tier

    def test_components_and_markup(self):
        self.cfg.markup_bp = 1000
        o = rates.quote(self.db, self.cfg, self.reg, [PKG, PKG], "US", 20000)[0]   # 2 parcels, insured, over free threshold? 20000>=7500
        self.assertEqual(o["packaging_cents"], 150)
        self.assertEqual(o["insurance_cents"], 200)
        self.assertEqual(o["markup_cents"], o["base_cents"] // 10)
        self.assertEqual(o["total_cents"], 0)             # free shipping applied
        o2 = rates.quote(self.db, self.cfg, self.reg, [PKG], "US", 5000)[0]
        self.assertEqual(o2["total_cents"], o2["base_cents"] + 75 + 150 + o2["markup_cents"])

    def test_international_and_no_service(self):
        self.assertEqual(rates.quote(self.db, self.cfg, self.reg, [PKG], "GB", 100)[0]["zone"], "international")
        with self.assertRaises(Invalid):
            rates.quote(self.db, self.cfg, self.reg, [{**PKG, "weight_g": 500000}], "US", 100)

    def test_estimates_are_labeled_and_sandbox_hidden(self):
        o = rates.quote(self.db, self.cfg, self.reg, [PKG], "US", 100)
        self.assertTrue(all(x["is_estimate"] and x["source"] == "manual_rate_table" for x in o))
        self.cfg.allow_sandbox_rates = True
        self.assertIn("sandbox_test_data", [x["source"] for x in rates.quote(self.db, self.cfg, self.reg, [PKG], "US", 100)])

    def test_server_recalculates_and_rejects_tampered_shipping(self):
        self.product()
        with self.assertRaises(Conflict) as cm:
            orders.checkout(self.db, self.cfg, self.reg, {"email": "a@b.co", "items": [{"sku": "SKU1", "qty": 1}], "address": ADDR,
                                                        "service_code": "STD", "displayed_shipping_cents": 1}, "kk")
        self.assertEqual(cm.exception.code, "shipping_changed")

    def test_client_cannot_set_prices(self):
        self.product(price=2000)
        o = orders.checkout(self.db, self.cfg, self.reg, {"email": "a@b.co", "items": [{"sku": "SKU1", "qty": 1, "unit_price_cents": 1}],
                                                        "address": ADDR, "service_code": "STD"}, "kp")
        self.assertEqual(o["items"][0]["unit_price_cents"], 2000)


class PaymentSync(Base):
    def test_unpaid_order_not_released(self):
        self.product()
        o = self.order(paid=False)
        self.assertEqual(o["status"], "pending_payment")
        with self.assertRaises(Conflict):
            fulfillment.pick_list(self.db, o["id"])
        with self.assertRaises(Conflict):
            fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")

    def test_partial_payment_then_full(self):
        self.product()
        o = self.order(paid=False)
        o = self.pay_order(o, amount=100)
        self.assertEqual(o["status"], "partially_paid")
        o = self.pay_order(o, amount=o["total_cents"] - 100)
        self.assertEqual(o["status"], "awaiting_fulfillment")

    def test_duplicate_payment_webhook_does_not_double_count(self):
        self.product()
        o = self.order(paid=False)
        self.pay.payments["p1"] = {"order_id": o["id"], "status": "captured", "amount_cents": o["total_cents"]}
        orders.confirm_payment(self.db, self.pay, o["id"], "p1")
        o2 = orders.confirm_payment(self.db, self.pay, o["id"], "p1")
        self.assertEqual(o2["paid_cents"], o["total_cents"])

    def test_payment_reference_cannot_be_applied_to_another_order(self):
        self.product(qty=4)
        first = self.order(paid=False)
        second = self.order(paid=False)
        self.pay.payments["owned-by-first"] = {
            "order_id": first["id"], "status": "captured", "amount_cents": first["total_cents"]
        }
        with self.assertRaises(Conflict) as cm:
            orders.confirm_payment(self.db, self.pay, second["id"], "owned-by-first")
        self.assertEqual(cm.exception.code, "payment_order_mismatch")
        self.assertEqual(orders.get_order(self.db, second["id"])["paid_cents"], 0)

    def test_payment_reference_cannot_be_reused_after_capture(self):
        self.product(qty=4)
        first = self.order(paid=False)
        second = self.order(paid=False)
        self.pay_order(first, ref="same-reference")
        with self.assertRaises(Conflict) as cm:
            orders.confirm_payment(self.db, self.pay, second["id"], "same-reference")
        self.assertEqual(cm.exception.code, "payment_reference_reused")

    def test_invalid_provider_capture_is_rejected(self):
        self.product()
        o = self.order(paid=False)
        self.pay.payments["bad-capture"] = {"order_id": o["id"], "status": "captured", "amount_cents": True}
        with self.assertRaises(AppError) as cm:
            orders.confirm_payment(self.db, self.pay, o["id"], "bad-capture")
        self.assertEqual(cm.exception.code, "payment_provider_error")
        self.assertEqual(orders.get_order(self.db, o["id"])["paid_cents"], 0)

    def test_boolean_provider_order_id_is_rejected(self):
        self.product()
        o = self.order(paid=False)
        self.assertEqual(o["id"], 1)
        self.pay.payments["boolean-order-id"] = {"order_id": True, "status": "captured",
                                                  "amount_cents": o["total_cents"]}
        with self.assertRaises(Conflict) as cm:
            orders.confirm_payment(self.db, self.pay, o["id"], "boolean-order-id")
        self.assertEqual(cm.exception.code, "payment_order_mismatch")
        self.assertEqual(orders.get_order(self.db, o["id"])["paid_cents"], 0)

    def test_failed_payment_releases_stock(self):
        self.product(qty=3)
        o = self.order(qty=3, paid=False)
        self.assertEqual(inventory.get_product(self.db, 1)["available"], 0)
        self.pay.payments["bad"] = {"order_id": o["id"], "status": "failed", "amount_cents": 0}
        self.assertEqual(orders.confirm_payment(self.db, self.pay, o["id"], "bad")["status"], "canceled")
        self.assertEqual(inventory.get_product(self.db, 1)["available"], 3)

    def test_cancel_releases_and_flags_refund(self):
        self.product(qty=3)
        o = self.order(qty=2)
        c = orders.cancel_order(self.db, o["id"], "a")
        self.assertEqual((c["status"], c["refund_due_cents"]), ("canceled", o["total_cents"]))
        self.assertEqual(inventory.get_product(self.db, 1)["available"], 3)

    def test_checkout_idempotent(self):
        self.product(qty=3)
        a = self.order(key="same", paid=False)
        b = self.order(key="same", paid=False)
        self.assertEqual(a["id"], b["id"])
        self.assertEqual(inventory.get_product(self.db, 1)["reserved"], 1)


class Fulfillment(Base):
    def label(self, sid, carrier="sandbox"):
        ap = fulfillment.request_label_approval(self.db, sid, "w", 5000)
        approvals.decide(self.db, ap, True, "ceo")
        return fulfillment.buy_label(self.db, self.reg, self.cfg, sid, carrier, ap, "w", sleep=lambda s: None), ap

    def test_split_shipment_multiple_packages_partial_fulfillment(self):
        self.product(qty=10)
        o = self.order(qty=4)
        iid = o["items"][0]["id"]
        s1 = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": iid, "qty": 3}], [PKG, PKG], "w")
        self.assertEqual(self.db.one("SELECT COUNT(*) n FROM packages WHERE shipment_id=?", (s1,))["n"], 2)
        with self.assertRaises(Conflict):      # only 1 left unallocated
            fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": iid, "qty": 2}], [PKG], "w")
        self.label(s1)
        fulfillment.dispatch(self.db, s1, "w")
        self.assertEqual(orders.get_order(self.db, o["id"])["status"], "partially_shipped")
        p = inventory.get_product(self.db, 1)
        self.assertEqual((p["on_hand"], p["reserved"]), (7, 1))
        s2 = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": iid, "qty": 1}], [PKG], "w")
        self.label(s2)
        fulfillment.dispatch(self.db, s2, "w")
        self.assertEqual(orders.get_order(self.db, o["id"])["status"], "shipped")
        self.assertEqual(inventory.get_product(self.db, 1)["on_hand"], 6)

    def test_label_needs_approval(self):
        self.product()
        o = self.order()
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")
        with self.assertRaises(ApprovalRequired):
            fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", None, "w")
        ap = fulfillment.request_label_approval(self.db, s, "w", 5000)
        with self.assertRaises(ApprovalRequired):       # pending, not approved
            fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", ap, "w")
        approvals.decide(self.db, ap, False, "ceo")
        with self.assertRaises(ApprovalRequired):       # denied
            fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", ap, "w")
        self.assertEqual(self.reg.get("sandbox").calls, 0)

    def test_sandbox_label_is_never_valid_postage_and_duplicates_dont_repurchase(self):
        self.product()
        o = self.order()
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")
        lab, ap = self.label(s)
        self.assertEqual((lab["is_sandbox"], lab["valid_postage"]), (1, 0))
        again = fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", ap, "w")
        self.assertEqual(again["id"], lab["id"])
        self.assertEqual(self.reg.get("sandbox").calls, 1)
        self.assertEqual(self.db.one("SELECT COUNT(*) n FROM labels WHERE shipment_id=? AND status='active'", (s,))["n"], 1)

    def test_live_carriers_refuse_without_verified_account(self):
        self.product()
        o = self.order()
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")
        ap = fulfillment.request_label_approval(self.db, s, "w", 5000)
        approvals.decide(self.db, ap, True, "ceo")
        for c in ("usps", "ups", "fedex", "dhl"):
            with self.assertRaises(CarrierNotConfigured):
                fulfillment.buy_label(self.db, self.reg, self.cfg, s, c, ap, "w")
        # even if someone marks the account live+verified, the adapter is unimplemented -> still no fabricated label
        with self.db.tx() as c:
            c.execute("INSERT INTO carrier_accounts(carrier,mode,verified_at) VALUES('usps','live','2026-01-01')")
        with self.assertRaises(CarrierNotConfigured):
            fulfillment.buy_label(self.db, self.reg, self.cfg, s, "usps", ap, "w")
        self.assertFalse(any(x["live_verified"] for x in self.reg.status()))
        self.assertEqual(self.db.one("SELECT status FROM labels WHERE shipment_id=?", (s,))["status"], "failed")

    def test_carrier_failure_then_retry_succeeds_without_burning_approval(self):
        self.product()
        o = self.order()
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")
        ap = fulfillment.request_label_approval(self.db, s, "w", 5000)
        approvals.decide(self.db, ap, True, "ceo")
        sb = self.reg.get("sandbox")
        sb.fail_next = [CarrierError("down", retryable=False)]
        with self.assertRaises(CarrierError):
            fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", ap, "w", sleep=lambda x: None)
        self.assertEqual(self.db.all("SELECT status FROM labels WHERE shipment_id=?", (s,))[0]["status"], "failed")
        lab = fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", ap, "w", sleep=lambda x: None)
        self.assertEqual(lab["status"], "active")

    def test_retry_helper(self):
        n = {"i": 0}
        sleeps = []

        def flaky():
            n["i"] += 1
            if n["i"] < 3:
                raise CarrierError("rate limited", retryable=True, retry_after=7)
            return "ok"
        self.assertEqual(with_retries(flaky, sleep=sleeps.append), "ok")
        self.assertEqual(sleeps, [7, 7])
        with self.assertRaises(CarrierError):
            with_retries(lambda: (_ for _ in ()).throw(CarrierError("bad", retryable=False)), sleep=sleeps.append)

    def test_dispatch_requires_label_and_is_idempotent(self):
        self.product(qty=5)
        o = self.order(qty=2)
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 2}], [PKG], "w")
        with self.assertRaises(Conflict):
            fulfillment.dispatch(self.db, s, "w")
        self.label(s)
        fulfillment.dispatch(self.db, s, "w")
        fulfillment.dispatch(self.db, s, "w")
        self.assertEqual(inventory.get_product(self.db, 1)["on_hand"], 3)       # decremented once
        self.assertEqual(self.db.one("SELECT shipped_qty FROM order_items")["shipped_qty"], 2)

    def test_tracking_webhook_signature_and_lifecycle(self):
        self.product()
        o = self.order()
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")
        lab, _ = self.label(s)
        fulfillment.dispatch(self.db, s, "w")
        secret = "whsec"
        with self.db.tx() as c:
            c.execute("INSERT INTO carrier_accounts(carrier,mode,webhook_secret) VALUES('sandbox','sandbox',?)", (secret,))
        ad = self.reg.get("sandbox")
        body = json.dumps({"tracking_number": lab["tracking_number"]}).encode()
        good = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        self.assertTrue(ad.verify_webhook(body, good, secret))
        self.assertFalse(ad.verify_webhook(body, "deadbeef", secret))
        self.assertFalse(ad.verify_webhook(body, good, None))
        self.assertFalse(ad.verify_webhook(b"tampered", good, secret))
        tn = lab["tracking_number"]
        fulfillment.ingest_tracking(self.db, "sandbox", tn, "e1", "in_transit", "2026-11-01T10:00:00+00:00")
        self.assertTrue(fulfillment.ingest_tracking(self.db, "sandbox", tn, "e1", "in_transit", "2026-11-01T10:00:00+00:00")["duplicate"])
        fulfillment.ingest_tracking(self.db, "sandbox", tn, "e0", "accepted", "2026-11-01T09:00:00+00:00")   # out of order
        self.assertEqual(self.db.one("SELECT status FROM shipments WHERE id=?", (s,))["status"], "in_transit")
        fulfillment.ingest_tracking(self.db, "sandbox", tn, "e2", "delivered", "2026-11-03T10:00:00+00:00")
        self.assertEqual(orders.get_order(self.db, o["id"])["status"], "delivered")
        self.assertEqual(len(fulfillment.public_tracking(self.db, tn)["events"]), 3)
        self.assertNotIn("email", json.dumps(fulfillment.public_tracking(self.db, tn)))

    def test_reports_separate_sandbox_and_estimates(self):
        self.product()
        o = self.order()
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": 1}], [PKG], "w")
        self.label(s)
        r = reports.shipping_financials(self.db)
        self.assertEqual(r["actual_postage_cents"], 0)
        self.assertGreater(r["sandbox_postage_cents_excluded"], 0)
        self.assertEqual(r["shipping_revenue_cents"], o["shipping_cents"])


class Returns(Base):
    def delivered_order(self, qty=2):
        self.product(qty=10)
        o = self.order(qty=qty)
        s = fulfillment.create_shipment(self.db, o["id"], [{"order_item_id": o["items"][0]["id"], "qty": qty}], [PKG], "w")
        ap = fulfillment.request_label_approval(self.db, s, "w", 5000)
        approvals.decide(self.db, ap, True, "ceo")
        lab = fulfillment.buy_label(self.db, self.reg, self.cfg, s, "sandbox", ap, "w")
        fulfillment.dispatch(self.db, s, "w")
        fulfillment.ingest_tracking(self.db, "sandbox", lab["tracking_number"], "d", "delivered", "2026-11-20T00:00:00+00:00")
        return orders.get_order(self.db, o["id"])

    def test_eligibility(self):
        self.product()
        o = self.order()
        with self.assertRaises(Conflict):       # not delivered
            returns.request_return(self.db, self.cfg, o["id"], [{"order_item_id": 1, "qty": 1}], "x", "refund", "a")

    def test_window_and_quantity(self):
        from datetime import datetime, timezone
        o = self.delivered_order()
        iid = o["items"][0]["id"]
        with self.assertRaises(Conflict):
            returns.request_return(self.db, self.cfg, o["id"], [{"order_item_id": iid, "qty": 3}], "x", "refund", "a")
        with self.assertRaises(Conflict):
            returns.request_return(self.db, self.cfg, o["id"], [{"order_item_id": iid, "qty": 1}], "x", "refund", "a",
                                   now=datetime(2027, 3, 1, tzinfo=timezone.utc))

    def test_full_refund_flow_restocks_and_is_idempotent_and_permissioned(self):
        o = self.delivered_order()
        iid = o["items"][0]["id"]
        rid = returns.request_return(self.db, self.cfg, o["id"], [{"order_item_id": iid, "qty": 1}], "x", "refund", "a")
        returns.approve(self.db, rid, "a", return_shipping_charge_cents=300)
        returns.receive_and_inspect(self.db, rid, {str(iid): "resellable"}, "w")
        self.assertEqual(inventory.get_product(self.db, 1)["on_hand"], 9)     # 10 - 2 shipped + 1 restocked
        with self.assertRaises(Forbidden):
            returns.refund(self.db, self.pay, rid, "w", False)
        a = returns.refund(self.db, self.pay, rid, "f", True)
        b = returns.refund(self.db, self.pay, rid, "f", True)
        self.assertEqual((a["amount_cents"], a["id"]), (2000 - 300, b["id"]))
        self.assertEqual(len(self.pay.refunds), 1)
        self.assertEqual(orders.get_order(self.db, o["id"])["refunded_cents"], 1700)

    def test_damaged_not_restocked(self):
        o = self.delivered_order()
        iid = o["items"][0]["id"]
        rid = returns.request_return(self.db, self.cfg, o["id"], [{"order_item_id": iid, "qty": 1}], "x", "refund", "a")
        returns.approve(self.db, rid, "a")
        returns.receive_and_inspect(self.db, rid, {str(iid): "damaged"}, "w")
        self.assertEqual(inventory.get_product(self.db, 1)["on_hand"], 8)

    def test_exchange_creates_replacement_order(self):
        o = self.delivered_order()
        iid = o["items"][0]["id"]
        rid = returns.request_return(self.db, self.cfg, o["id"], [{"order_item_id": iid, "qty": 1}], "x", "exchange", "a")
        returns.approve(self.db, rid, "a")
        returns.receive_and_inspect(self.db, rid, {str(iid): "damaged"}, "w")
        nid = returns.create_exchange_order(self.db, rid, "a")
        self.assertEqual(orders.get_order(self.db, nid)["status"], "awaiting_fulfillment")
        self.assertEqual(inventory.get_product(self.db, 1)["reserved"], 1)
        with self.assertRaises(Conflict):
            returns.create_exchange_order(self.db, rid, "a")


class Notifications(Base):
    def test_blocked_without_approval_and_consent_respected(self):
        self.product()
        o = self.order()
        self.assertTrue(notifications.queue(self.db, o["id"], "order_confirmation"))
        with self.assertRaises(ApprovalRequired):
            notifications.dispatch_outbox(self.db, provider=object())
        ap = approvals.request(self.db, "enable_notifications", "global", "a")
        approvals.decide(self.db, ap, True, "ceo")
        with self.assertRaises(Exception) as cm:
            notifications.dispatch_outbox(self.db, provider=None)
        self.assertEqual(cm.exception.code, "provider_not_configured")
        with self.db.tx() as c:
            c.execute("UPDATE orders SET notify_ok=0 WHERE id=?", (o["id"],))
        self.assertFalse(notifications.queue(self.db, o["id"], "shipped"))
