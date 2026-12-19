import json

from . import inventory, rates
from .address import validate_address
from .db import audit
from .errors import AppError, Conflict, Invalid, NotFound

AWAITING = "awaiting_fulfillment"


class PaymentPort:
    """Interface to the authorized merchant provider. The provider is the source of truth for payment state."""

    def verify_payment(self, payment_ref):    # -> {"order_id": int, "status": str, "amount_cents": int}
        raise NotImplementedError

    def refund(self, payment_ref, amount_cents, idem_key):   # -> {"provider_ref": str}
        raise NotImplementedError


class UnconfiguredPayment(PaymentPort):
    def verify_payment(self, payment_ref):
        raise AppError("Payment provider not configured", code="payment_not_configured", status=503)

    refund = verify_payment


def _price_items(db, items, dest_country):
    if not items:
        raise Invalid("Order has no items")
    lines, seen = [], set()
    for it in items:
        sku, qty = it.get("sku"), it.get("qty")
        if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
            raise Invalid("qty must be a positive integer")
        if sku in seen:
            raise Invalid(f"Duplicate line for SKU {sku}; combine quantities")
        seen.add(sku)
        p = db.one("SELECT * FROM products WHERE sku=? AND active=1", (sku,))
        if not p:
            raise NotFound(f"Unknown or inactive SKU {sku}", code="unknown_sku")
        if dest_country in [x for x in p["restricted_countries"].split(",") if x]:
            raise Invalid(f"{sku} cannot be shipped to {dest_country}", code="shipping_restricted")
        lines.append({**p, "qty": qty})
    return lines


def quote_checkout(db, cfg, registry, items, address):
    addr = validate_address(address, cfg.blocked_countries)
    lines = _price_items(db, items, addr["country"])
    subtotal = sum(l["price_cents"] * l["qty"] for l in lines)
    parcel = rates.build_parcel(lines, cfg)
    return {"address": addr, "subtotal_cents": subtotal, "options": rates.quote(db, cfg, registry, [parcel], addr["country"], subtotal)}


def checkout(db, cfg, registry, payload, idempotency_key):
    """Server-side repricing + shipping recalculation, stock hold, order creation (unpaid)."""
    if not idempotency_key:
        raise Invalid("Idempotency-Key required")
    prior = db.one("SELECT result FROM idempotency WHERE scope='checkout' AND key=?", (idempotency_key,))
    if prior:
        return get_order(db, json.loads(prior["result"])["id"])
    email = (payload.get("email") or "").strip()
    if "@" not in email:
        raise Invalid("Valid email required")
    q = quote_checkout(db, cfg, registry, payload.get("items"), payload.get("address"))
    chosen = next((o for o in q["options"] if o["service_code"] == payload.get("service_code")), None)
    if not chosen:
        raise Invalid("Selected shipping service unavailable", code="service_unavailable")
    shown = payload.get("displayed_shipping_cents")
    if shown is not None and shown != chosen["total_cents"]:
        raise Conflict("Shipping charge changed; please review", code="shipping_changed", current_cents=chosen["total_cents"])
    lines = _price_items(db, payload["items"], q["address"]["country"])
    with db.tx() as c:
        total = q["subtotal_cents"] + chosen["total_cents"]
        cur = c.execute("INSERT INTO orders(status,email,address,subtotal_cents,shipping_cents,shipping_service,shipping_quote,"
                        "total_cents,notify_ok) VALUES('pending_payment',?,?,?,?,?,?,?,?)",
                        (email, json.dumps(q["address"]), q["subtotal_cents"], chosen["total_cents"], chosen["service_code"],
                         json.dumps(chosen), total, 1 if payload.get("notify_ok") else 0))
        oid = cur.lastrowid
        for l in lines:
            ic = c.execute("INSERT INTO order_items(order_id,product_id,sku,qty,unit_price_cents) VALUES(?,?,?,?,?)",
                           (oid, l["id"], l["sku"], l["qty"], l["price_cents"]))
            inventory.reserve(c, ic.lastrowid, l["id"], l["qty"])   # Conflict -> whole tx rolls back (no oversell)
        c.execute("INSERT INTO idempotency(scope,key,result) VALUES('checkout',?,?)", (idempotency_key, json.dumps({"id": oid})))
        audit(c, "customer", "checkout", "order", oid, {"total": total})
    return get_order(db, oid)


def get_order(db, order_id):
    o = db.one("SELECT * FROM orders WHERE id=?", (order_id,))
    if not o:
        raise NotFound(f"Order {order_id} not found")
    o["address"], o["shipping_quote"] = json.loads(o["address"]), json.loads(o["shipping_quote"])
    o["items"] = db.all("SELECT * FROM order_items WHERE order_id=?", (order_id,))
    return o


def confirm_payment(db, port, order_id, payment_ref):
    """Verifies provider ownership and amount; each payment reference belongs to one order."""
    if not isinstance(payment_ref, str) or not payment_ref.strip():
        raise Invalid("payment_ref is required")
    prior = db.one("SELECT order_id FROM payments WHERE payment_ref=?", (payment_ref,))
    if prior:
        if prior["order_id"] != order_id:
            raise Conflict("Payment reference belongs to another order", code="payment_reference_reused")
        return get_order(db, order_id)
    if not db.one("SELECT 1 FROM orders WHERE id=?", (order_id,)):
        raise NotFound("Order not found")
    info = port.verify_payment(payment_ref)
    provider_order_id = info.get("order_id") if isinstance(info, dict) else None
    if (isinstance(provider_order_id, bool) or not isinstance(provider_order_id, int)
            or provider_order_id != order_id):
        raise Conflict("Verified payment does not belong to this order", code="payment_order_mismatch")
    status = info.get("status")
    if status not in ("captured", "failed", "pending"):
        raise AppError("Payment provider returned an invalid status", code="payment_provider_error", status=502)
    raw_amount = info.get("amount_cents")
    if isinstance(raw_amount, bool) or not isinstance(raw_amount, int) or raw_amount < 0:
        raise AppError("Payment provider returned an invalid amount", code="payment_provider_error", status=502)
    if status == "captured" and raw_amount == 0:
        raise AppError("Payment provider returned a zero-value capture", code="payment_provider_error", status=502)
    with db.tx() as c:
        prior = c.execute("SELECT order_id FROM payments WHERE payment_ref=?", (payment_ref,)).fetchone()
        if prior:
            if prior["order_id"] != order_id:
                raise Conflict("Payment reference belongs to another order", code="payment_reference_reused")
            return get_order(db, order_id)
        o = c.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()
        if not o:
            raise NotFound("Order not found")
        if status == "pending":
            raise Conflict("Payment still pending", code="payment_pending")
        if status != "captured":
            c.execute("INSERT INTO payments(payment_ref,order_id,amount_cents,status) VALUES(?,?,?,'failed')", (payment_ref, order_id, 0))
            if o["status"] == "pending_payment":
                c.execute("UPDATE orders SET status='canceled' WHERE id=?", (order_id,))
                inventory.release_order(c, order_id)
            audit(c, "payment", "payment_failed", "order", order_id)
            return get_order(db, order_id)
        amt = raw_amount
        c.execute("INSERT INTO payments(payment_ref,order_id,amount_cents,status) VALUES(?,?,?,'captured')", (payment_ref, order_id, amt))
        paid = o["paid_cents"] + amt
        if o["status"] == "canceled":
            c.execute("UPDATE orders SET paid_cents=?, refund_due_cents=refund_due_cents+? WHERE id=?", (paid, amt, order_id))
        elif paid >= o["total_cents"]:
            new = AWAITING if o["status"] in ("pending_payment", "partially_paid") else o["status"]
            c.execute("UPDATE orders SET paid_cents=?, status=? WHERE id=?", (paid, new, order_id))
        else:
            c.execute("UPDATE orders SET paid_cents=?, status='partially_paid' WHERE id=?", (paid, order_id))
        audit(c, "payment", "payment_captured", "order", order_id, {"ref": payment_ref, "amount": amt})
    return get_order(db, order_id)


def cancel_order(db, order_id, actor):
    with db.tx() as c:
        o = c.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()
        if not o:
            raise NotFound("Order not found")
        if o["status"] == "canceled":
            return get_order(db, order_id)
        if c.execute("SELECT 1 FROM order_items WHERE order_id=? AND shipped_qty>0", (order_id,)).fetchone() or \
           c.execute("SELECT 1 FROM shipments WHERE order_id=? AND status NOT IN('canceled')", (order_id,)).fetchone():
            raise Conflict("Order has shipments; cancel/void them or use returns", code="has_shipments")
        c.execute("UPDATE orders SET status='canceled', refund_due_cents=? WHERE id=?", (o["paid_cents"] - o["refunded_cents"], order_id))
        inventory.release_order(c, order_id, actor)
        audit(c, actor, "cancel", "order", order_id)
    return get_order(db, order_id)


def list_orders(db, status=None, q=None, sort="id", desc=True, limit=100):
    sql, a = "SELECT id,status,email,total_cents,shipping_cents,paid_cents,created_at FROM orders WHERE 1=1", []
    if status:
        sql += " AND status=?"
        a.append(status)
    if q:
        sql += " AND (email LIKE ? OR CAST(id AS TEXT)=?)"
        a += [f"%{q}%", q]
    sort = sort if sort in ("id", "created_at", "total_cents", "status") else "id"
    return db.all(sql + f" ORDER BY {sort} {'DESC' if desc else 'ASC'} LIMIT ?", [*a, min(int(limit), 500)])
