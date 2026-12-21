import json
from datetime import datetime, timezone

from . import approvals, inventory
from .db import audit
from .errors import Conflict, Forbidden, Invalid, NotFound


def request_return(db, cfg, order_id, items, reason, kind, actor, now=None):
    now = now or datetime.now(timezone.utc)
    if kind not in ("refund", "exchange"):
        raise Invalid("kind must be refund or exchange")
    with db.tx() as c:
        if not c.execute("SELECT 1 FROM orders WHERE id=?", (order_id,)).fetchone():
            raise NotFound("Order not found")
        deliv = c.execute("SELECT MAX(delivered_at) d FROM shipments WHERE order_id=? AND status='delivered'", (order_id,)).fetchone()["d"]
        if not deliv:
            raise Conflict("Not eligible: nothing delivered yet", code="not_eligible")
        d = datetime.fromisoformat(deliv.replace("Z", "+00:00"))
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        if (now - d).days > cfg.return_window_days:
            raise Conflict("Not eligible: return window expired", code="window_expired")
        rid = c.execute("INSERT INTO returns(order_id,kind,status,reason) VALUES(?,?,'requested',?)", (order_id, kind, reason)).lastrowid
        for it in items:
            row = c.execute("SELECT * FROM order_items WHERE id=? AND order_id=?", (it.get("order_item_id"), order_id)).fetchone()
            q = it.get("qty")
            if not row or not isinstance(q, int) or q <= 0:
                raise Invalid("Invalid return item")
            pending = c.execute("SELECT COALESCE(SUM(ri.qty),0) q FROM return_items ri JOIN returns r ON r.id=ri.return_id "
                                "WHERE ri.order_item_id=? AND r.status NOT IN('rejected','canceled') AND r.id!=?", (row["id"], rid)).fetchone()["q"]
            if pending + q > row["shipped_qty"]:
                raise Conflict("Return quantity exceeds shipped quantity", code="over_return")
            c.execute("INSERT INTO return_items(return_id,order_item_id,qty) VALUES(?,?,?)", (rid, row["id"], q))
        audit(c, actor, "request", "return", rid)
    return rid


def approve(db, return_id, actor, return_shipping_charge_cents=0):
    with db.tx() as c:
        r = c.execute("SELECT * FROM returns WHERE id=?", (return_id,)).fetchone()
        if not r:
            raise NotFound("Return not found")
        if r["status"] != "requested":
            raise Conflict("Return not in requested state")
        c.execute("UPDATE returns SET status='approved', return_shipping_charge_cents=? WHERE id=?", (return_shipping_charge_cents, return_id))
        audit(c, actor, "approve", "return", return_id)


def receive_and_inspect(db, return_id, conditions, actor, bin_id=inventory.DEFAULT_BIN):
    """conditions: {order_item_id: 'resellable'|'damaged'}. Resellable units are restocked (audited movement)."""
    with db.tx() as c:
        r = c.execute("SELECT * FROM returns WHERE id=?", (return_id,)).fetchone()
        if not r or r["status"] != "approved":
            raise Conflict("Return must be approved before receipt")
        for ri in c.execute("SELECT * FROM return_items WHERE return_id=?", (return_id,)).fetchall():
            cond = conditions.get(str(ri["order_item_id"])) or conditions.get(ri["order_item_id"])
            if cond not in ("resellable", "damaged"):
                raise Invalid("condition required for every item")
            c.execute("UPDATE return_items SET condition=? WHERE id=?", (cond, ri["id"]))
            c.execute("UPDATE order_items SET returned_qty=returned_qty+? WHERE id=?", (ri["qty"], ri["order_item_id"]))
            if cond == "resellable":
                pid = c.execute("SELECT product_id FROM order_items WHERE id=?", (ri["order_item_id"],)).fetchone()["product_id"]
                inventory._adjust(c, pid, bin_id, ri["qty"], "return_restock", f"return:{return_id}", actor)
        c.execute("UPDATE returns SET status='received' WHERE id=?", (return_id,))
        audit(c, actor, "receive", "return", return_id, conditions)


def refund(db, port, return_id, actor, has_refund_permission):
    """Refund via the merchant provider. Idempotent per return; amount derived server-side."""
    if not has_refund_permission:
        raise Forbidden("refunds.issue permission required")
    with db.tx() as c:
        r = c.execute("SELECT * FROM returns WHERE id=?", (return_id,)).fetchone()
        if not r:
            raise NotFound("Return not found")
        done = c.execute("SELECT * FROM refunds WHERE idem_key=?", (f"return-{return_id}",)).fetchone()
        if done:
            return dict(done)
        if r["status"] != "received" or r["kind"] != "refund":
            raise Conflict("Only received refund-type returns can be refunded")
        value = sum(x["qty"] * x["unit_price_cents"] for x in c.execute(
            "SELECT ri.qty, oi.unit_price_cents FROM return_items ri JOIN order_items oi ON oi.id=ri.order_item_id "
            "WHERE ri.return_id=? AND ri.condition IS NOT NULL", (return_id,)))
        amount = max(0, value - r["return_shipping_charge_cents"])
        o = c.execute("SELECT * FROM orders WHERE id=?", (r["order_id"],)).fetchone()
        if amount > o["paid_cents"] - o["refunded_cents"]:
            raise Conflict("Refund exceeds refundable balance", code="over_refund")
        pay = c.execute("SELECT payment_ref FROM payments WHERE order_id=? AND status='captured' ORDER BY at LIMIT 1", (r["order_id"],)).fetchone()
        res = port.refund(pay["payment_ref"], amount, f"return-{return_id}")
        rid = c.execute("INSERT INTO refunds(order_id,return_id,amount_cents,provider_ref,idem_key,actor) VALUES(?,?,?,?,?,?)",
                        (r["order_id"], return_id, amount, res.get("provider_ref"), f"return-{return_id}", actor)).lastrowid
        c.execute("UPDATE orders SET refunded_cents=refunded_cents+? WHERE id=?", (amount, r["order_id"]))
        c.execute("UPDATE returns SET status='refunded', refund_cents=? WHERE id=?", (amount, return_id))
        audit(c, actor, "refund", "return", return_id, {"amount": amount})
        return dict(c.execute("SELECT * FROM refunds WHERE id=?", (rid,)).fetchone())


def create_exchange_order(db, return_id, actor):
    """Zero-charge replacement order for the returned items (reserves stock; goes straight to fulfillment)."""
    with db.tx() as c:
        r = c.execute("SELECT * FROM returns WHERE id=?", (return_id,)).fetchone()
        if not r or r["kind"] != "exchange" or r["status"] != "received":
            raise Conflict("Only received exchange returns can create a replacement order")
        if c.execute("SELECT 1 FROM idempotency WHERE scope='exchange' AND key=?", (str(return_id),)).fetchone():
            raise Conflict("Replacement already created")
        o = c.execute("SELECT * FROM orders WHERE id=?", (r["order_id"],)).fetchone()
        nid = c.execute("INSERT INTO orders(status,email,address,subtotal_cents,shipping_cents,shipping_service,shipping_quote,total_cents,"
                        "paid_cents) VALUES('awaiting_fulfillment',?,?,0,0,?,?,0,0)",
                        (o["email"], o["address"], o["shipping_service"], o["shipping_quote"])).lastrowid
        for ri in c.execute("SELECT ri.*, oi.product_id, oi.sku FROM return_items ri JOIN order_items oi ON oi.id=ri.order_item_id WHERE return_id=?", (return_id,)).fetchall():
            ic = c.execute("INSERT INTO order_items(order_id,product_id,sku,qty,unit_price_cents) VALUES(?,?,?,?,0)",
                           (nid, ri["product_id"], ri["sku"], ri["qty"])).lastrowid
            inventory.reserve(c, ic, ri["product_id"], ri["qty"])
        c.execute("INSERT INTO idempotency(scope,key,result) VALUES('exchange',?,?)", (str(return_id), json.dumps({"id": nid})))
        c.execute("UPDATE returns SET status='exchanged' WHERE id=?", (return_id,))
        audit(c, actor, "exchange_order", "return", return_id, {"new_order": nid})
        return nid
