import json

from . import approvals, inventory
from .carriers import with_retries
from .db import audit
from .errors import CarrierError, Conflict, Invalid, NotFound

RANK = {"label_created": 1, "awaiting_pickup": 2, "accepted": 3, "in_transit": 4, "out_for_delivery": 5,
        "delivery_attempted": 5, "delivered": 9}
SIDE = {"exception", "returned_to_sender"}
RELEASABLE = ("awaiting_fulfillment", "partially_shipped")


def pick_list(db, order_id):
    o = db.one("SELECT status FROM orders WHERE id=?", (order_id,))
    if not o:
        raise NotFound("Order not found")
    if o["status"] not in RELEASABLE:
        raise Conflict("Order is not released for fulfillment (payment not verified)", code="not_released")
    return db.all("""SELECT i.id order_item_id, i.sku, p.name, b.code bin, w.code warehouse,
                  r.qty-r.consumed_qty-r.released_qty qty FROM reservations r JOIN order_items i ON i.id=r.order_item_id
                  JOIN products p ON p.id=i.product_id JOIN bins b ON b.id=r.bin_id JOIN warehouses w ON w.id=b.warehouse_id
                  WHERE i.order_id=? AND r.qty-r.consumed_qty-r.released_qty>0 ORDER BY w.code,b.code""", (order_id,))


def packing_slip(db, order_id):
    o = db.one("SELECT * FROM orders WHERE id=?", (order_id,))
    if not o:
        raise NotFound("Order not found")
    a = json.loads(o["address"])
    lines = [f"PACKING SLIP  Order #{order_id}", f"Ship to: {a['name']}, {a['line1']}, {a['city']} {a['postal']} {a['country']}"]
    for i in db.all("SELECT i.sku,p.name,i.qty FROM order_items i JOIN products p ON p.id=i.product_id WHERE order_id=?", (order_id,)):
        lines.append(f"  {i['qty']} x {i['sku']}  {i['name']}")
    return "\n".join(lines)


def create_shipment(db, order_id, items, packages, actor):
    if not items or not packages:
        raise Invalid("items and packages required")
    for p in packages:
        for k in ("weight_g", "length_mm", "width_mm", "height_mm"):
            if not isinstance(p.get(k), int) or p[k] <= 0:
                raise Invalid(f"package {k} must be a positive integer")
    with db.tx() as c:
        o = c.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()
        if not o:
            raise NotFound("Order not found")
        if o["status"] not in RELEASABLE:
            raise Conflict("Order is not released for fulfillment (payment not verified)", code="not_released")
        sid = c.execute("INSERT INTO shipments(order_id,status,service_code) VALUES(?,'packed',?)",
                        (order_id, o["shipping_service"])).lastrowid
        for it in items:
            row = c.execute("SELECT * FROM order_items WHERE id=? AND order_id=?", (it["order_item_id"], order_id)).fetchone()
            if not row or not isinstance(it.get("qty"), int) or it["qty"] <= 0:
                raise Invalid("Invalid shipment item")
            planned = c.execute("SELECT COALESCE(SUM(si.qty),0) q FROM shipment_items si JOIN shipments s ON s.id=si.shipment_id "
                                "WHERE si.order_item_id=? AND s.status!='canceled' AND s.id!=?", (row["id"], sid)).fetchone()["q"]
            if planned + it["qty"] > row["qty"]:
                raise Conflict(f"Quantity exceeds unshipped quantity for item {row['id']}", code="over_shipment")
            c.execute("INSERT INTO shipment_items(shipment_id,order_item_id,qty) VALUES(?,?,?)", (sid, row["id"], it["qty"]))
        for p in packages:
            c.execute("INSERT INTO packages(shipment_id,weight_g,length_mm,width_mm,height_mm) VALUES(?,?,?,?,?)",
                      (sid, p["weight_g"], p["length_mm"], p["width_mm"], p["height_mm"]))
        audit(c, actor, "create", "shipment", sid, {"order": order_id})
    return sid


def request_label_approval(db, shipment_id, actor, max_cents):
    return approvals.request(db, "buy_label", f"shipment:{shipment_id}", actor, max_cents)


def buy_label(db, registry, cfg, shipment_id, carrier_name, approval_id, actor, sleep=None):
    """Billable. Requires an approved, unused CEO-gate approval. Idempotent: never creates a 2nd live label."""
    adapter = registry.get(carrier_name)
    acct = db.one("SELECT * FROM carrier_accounts WHERE carrier=?", (carrier_name,))
    if not adapter.is_sandbox and not (acct and acct["mode"] == "live" and acct["verified_at"]):
        from .errors import CarrierNotConfigured
        raise CarrierNotConfigured(f"{carrier_name} has no verified live account")
    with db.tx() as c:
        sh = c.execute("SELECT * FROM shipments WHERE id=?", (shipment_id,)).fetchone()
        if not sh:
            raise NotFound("Shipment not found")
        existing = c.execute("SELECT * FROM labels WHERE shipment_id=? AND status IN('pending','active')", (shipment_id,)).fetchone()
        if existing:
            return dict(existing)                       # duplicate request -> same label, no new purchase
        approvals.consume(c, approval_id, "buy_label", f"shipment:{shipment_id}")
        lid = c.execute("INSERT INTO labels(shipment_id,status,carrier,is_sandbox,approval_id) VALUES(?,?,?,?,?)",
                        (shipment_id, "pending", carrier_name, 1 if adapter.is_sandbox else 0, approval_id)).lastrowid
        parcels = [dict(r) for r in c.execute("SELECT * FROM packages WHERE shipment_id=?", (shipment_id,))]
        shipment = dict(sh)
    try:
        res = (with_retries(lambda: adapter.buy_label(shipment, parcels, sh["service_code"], f"label-{shipment_id}"),
                            **({"sleep": sleep} if sleep else {})))
    except Exception:
        with db.tx() as c:
            c.execute("UPDATE labels SET status='failed' WHERE id=?", (lid,))
            c.execute("UPDATE approvals SET used_at=NULL WHERE id=?", (approval_id,))   # nothing was bought
        raise
    with db.tx() as c:
        c.execute("UPDATE labels SET status='active', tracking_number=?, cost_cents=?, label_data=?, valid_postage=? WHERE id=?",
                  (res["tracking_number"], res["cost_cents"], res["label_data"], 0 if adapter.is_sandbox else 1, lid))
        c.execute("UPDATE shipments SET carrier=?, tracking_number=?, status='label_created' WHERE id=?",
                  (carrier_name, res["tracking_number"], shipment_id))
        c.execute("INSERT INTO shipping_costs(shipment_id,kind,category,cents,is_sandbox) VALUES(?,'actual','postage',?,?)",
                  (shipment_id, res["cost_cents"], 1 if adapter.is_sandbox else 0))
        audit(c, actor, "buy_label", "shipment", shipment_id, {"carrier": carrier_name, "sandbox": adapter.is_sandbox})
    return db.one("SELECT * FROM labels WHERE id=?", (lid,))


def void_label(db, registry, shipment_id, actor):
    with db.tx() as c:
        lab = c.execute("SELECT * FROM labels WHERE shipment_id=? AND status='active'", (shipment_id,)).fetchone()
        sh = c.execute("SELECT * FROM shipments WHERE id=?", (shipment_id,)).fetchone()
        if not lab:
            raise NotFound("No active label")
        if sh["dispatched"]:
            raise Conflict("Shipment already dispatched", code="already_dispatched")
        registry.get(lab["carrier"]).void_label(lab["tracking_number"])
        c.execute("UPDATE labels SET status='voided' WHERE id=?", (lab["id"],))
        c.execute("UPDATE shipments SET status='packed', tracking_number=NULL, carrier=NULL WHERE id=?", (shipment_id,))
        c.execute("DELETE FROM shipping_costs WHERE shipment_id=? AND kind='actual' AND category='postage'", (shipment_id,))
        audit(c, actor, "void_label", "shipment", shipment_id)


def dispatch(db, shipment_id, actor, packaging_cents=0, handling_cents=0):
    """Carrier handoff. Requires an active label. Consumes inventory exactly once."""
    with db.tx() as c:
        sh = c.execute("SELECT * FROM shipments WHERE id=?", (shipment_id,)).fetchone()
        if not sh:
            raise NotFound("Shipment not found")
        if sh["dispatched"]:
            return dict(sh)                              # idempotent
        if not c.execute("SELECT 1 FROM labels WHERE shipment_id=? AND status='active'", (shipment_id,)).fetchone():
            raise Conflict("Label required before dispatch", code="label_required")
        o = c.execute("SELECT status FROM orders WHERE id=?", (sh["order_id"],)).fetchone()
        if o["status"] not in RELEASABLE:
            raise Conflict("Order not released for fulfillment", code="not_released")
        for si in c.execute("SELECT * FROM shipment_items WHERE shipment_id=?", (shipment_id,)).fetchall():
            inventory.consume(c, si["order_item_id"], si["qty"], f"shipment:{shipment_id}", actor)
            c.execute("UPDATE order_items SET shipped_qty=shipped_qty+? WHERE id=?", (si["qty"], si["order_item_id"]))
        c.execute("UPDATE shipments SET dispatched=1, status='awaiting_pickup' WHERE id=?", (shipment_id,))
        for cat, cents in (("packaging", packaging_cents), ("handling", handling_cents)):
            if cents:
                c.execute("INSERT INTO shipping_costs(shipment_id,kind,category,cents) VALUES(?,'actual',?,?)", (shipment_id, cat, cents))
        left = c.execute("SELECT COUNT(*) n FROM order_items WHERE order_id=? AND shipped_qty<qty", (sh["order_id"],)).fetchone()["n"]
        c.execute("UPDATE orders SET status=? WHERE id=?", ("partially_shipped" if left else "shipped", sh["order_id"]))
        audit(c, actor, "dispatch", "shipment", shipment_id)
    return db.one("SELECT * FROM shipments WHERE id=?", (shipment_id,))


def ingest_tracking(db, carrier, tracking_number, event_id, status, occurred_at, raw=None):
    """Called only after the webhook signature was verified (or by an authenticated poller)."""
    if status not in RANK and status not in SIDE:
        raise Invalid(f"Unknown tracking status {status}")
    with db.tx() as c:
        sh = c.execute("SELECT * FROM shipments WHERE tracking_number=?", (tracking_number,)).fetchone()
        if not sh:
            raise NotFound("Unknown tracking number")
        if c.execute("SELECT 1 FROM tracking_events WHERE carrier=? AND event_id=?", (carrier, event_id)).fetchone():
            return {"duplicate": True}
        c.execute("INSERT INTO tracking_events(shipment_id,carrier,event_id,status,occurred_at,raw) VALUES(?,?,?,?,?,?)",
                  (sh["id"], carrier, event_id, status, occurred_at, json.dumps(raw) if raw else None))
        cur = sh["status"]
        advance = status in SIDE or RANK.get(status, 0) > RANK.get(cur, 0)
        if cur in ("delivered",) and status != "delivered":
            advance = False
        if advance:
            c.execute("UPDATE shipments SET status=?, delivered_at=? WHERE id=?",
                      (status, occurred_at if status == "delivered" else sh["delivered_at"], sh["id"]))
        if status == "delivered":
            pending = c.execute("SELECT COUNT(*) n FROM shipments WHERE order_id=? AND kind='outbound' AND status NOT IN('delivered','canceled')",
                                (sh["order_id"],)).fetchone()["n"]
            unshipped = c.execute("SELECT COUNT(*) n FROM order_items WHERE order_id=? AND shipped_qty<qty", (sh["order_id"],)).fetchone()["n"]
            if sh["kind"] == "outbound" and not pending and not unshipped:
                c.execute("UPDATE orders SET status='delivered' WHERE id=?", (sh["order_id"],))
    return {"duplicate": False}


def public_tracking(db, tracking_number):
    sh = db.one("SELECT id, status, carrier FROM shipments WHERE tracking_number=?", (tracking_number,))
    if not sh:
        raise NotFound("Tracking number not found")
    sh["events"] = db.all("SELECT status, occurred_at FROM tracking_events WHERE shipment_id=? ORDER BY occurred_at,id", (sh["id"],))
    sh.pop("id")
    return sh
