"""Inventory: every function reads/writes the database inside a transaction. No in-memory state."""
import json
import hashlib
import sqlite3

from .db import audit
from .errors import Conflict, Invalid, NotFound

EDITABLE = {"sku", "name", "description", "category", "price_cents", "image_url", "weight_g", "length_mm",
            "width_mm", "height_mm", "restricted_countries", "low_stock_threshold", "active"}
INT_FIELDS = {"price_cents", "weight_g", "length_mm", "width_mm", "height_mm", "low_stock_threshold", "active"}
DEFAULT_BIN = 1


def _clean(fields, creating):
    out = {}
    for k, v in fields.items():
        if k not in EDITABLE:
            raise Invalid(f"Unknown or non-editable field '{k}'")
        if k in INT_FIELDS:
            if isinstance(v, bool) or not isinstance(v, int) or v < 0:
                raise Invalid(f"'{k}' must be a non-negative integer (money in cents)")
        elif not isinstance(v, str):
            raise Invalid(f"'{k}' must be a string")
        out[k] = v.strip() if isinstance(v, str) else v
    if creating:
        for req in ("sku", "name", "price_cents"):
            if req not in out or out[req] in ("", None):
                raise Invalid(f"'{req}' is required")
    for k in ("sku", "name"):
        if k in out and not out[k]:
            raise Invalid(f"'{k}' cannot be empty")
    if "restricted_countries" in out:
        out["restricted_countries"] = ",".join(x.strip().upper() for x in out["restricted_countries"].split(",") if x.strip())
    return out


def get_product(db, product_id):
    p = db.one("SELECT * FROM products WHERE id=?", (product_id,))
    if not p:
        raise NotFound(f"Product {product_id} not found")
    return _with_stock(db, p)


def _with_stock(db, p):
    s = db.one("SELECT COALESCE(SUM(on_hand),0) oh, COALESCE(SUM(reserved),0) rs FROM stock WHERE product_id=?", (p["id"],))
    p["on_hand"], p["reserved"], p["available"] = s["oh"], s["rs"], s["oh"] - s["rs"]
    return p


def list_products(db, q=None, category=None, include_inactive=True, low_stock_only=False, sort="id"):
    sql, args = "SELECT * FROM products WHERE 1=1", []
    if q:
        sql += " AND (sku LIKE ? OR name LIKE ?)"
        args += [f"%{q}%", f"%{q}%"]
    if category:
        sql += " AND category=?"
        args.append(category)
    if not include_inactive:
        sql += " AND active=1"
    sort = sort if sort in ("id", "sku", "name", "price_cents", "updated_at") else "id"
    rows = [_with_stock(db, p) for p in db.all(sql + f" ORDER BY {sort}", args)]
    if low_stock_only:
        rows = [r for r in rows if r["available"] <= r["low_stock_threshold"]]
    return rows


def create_product(db, fields, actor, initial_qty=0, idempotency_key=None):
    data = _clean(fields, creating=True)
    if not isinstance(initial_qty, int) or initial_qty < 0:
        raise Invalid("initial_qty must be a non-negative integer")
    request_hash = hashlib.sha256(json.dumps(
        {"fields": data, "quantity": initial_qty}, sort_keys=True, separators=(",", ":")
    ).encode()).hexdigest()
    with db.tx() as c:
        if idempotency_key:
            hit = c.execute("SELECT result FROM idempotency WHERE scope='product.create' AND key=?",
                            (idempotency_key,)).fetchone()
            if hit:
                result = json.loads(hit["result"])
                if result.get("request_hash") not in (None, request_hash):
                    raise Conflict("Idempotency key was already used for a different product",
                                   code="idempotency_key_reused")
                return get_product(db, result["id"])
        cols = ",".join(data)
        try:
            cur = c.execute(f"INSERT INTO products({cols}) VALUES({','.join('?' * len(data))})", list(data.values()))
        except sqlite3.IntegrityError as e:
            raise Conflict(f"SKU '{data['sku']}' already exists", code="duplicate_sku") from e
        pid = cur.lastrowid
        if initial_qty:
            _adjust(c, pid, DEFAULT_BIN, initial_qty, "initial", None, actor)
        if idempotency_key:
            c.execute("INSERT INTO idempotency(scope,key,result) VALUES('product.create',?,?)",
                      (idempotency_key, json.dumps({"id": pid, "request_hash": request_hash})))
        audit(c, actor, "create", "product", pid, data)
    return get_product(db, pid)


def patch_product(db, product_id, fields, quantity, actor, expected_version=None, bin_id=DEFAULT_BIN):
    data = _clean(fields, creating=False)
    if not data and quantity is None:
        raise Invalid("No fields to update")
    if quantity is not None and (not isinstance(quantity, int) or isinstance(quantity, bool) or quantity < 0):
        raise Invalid("quantity must be a non-negative integer")
    if expected_version is not None and (
        not isinstance(expected_version, int) or isinstance(expected_version, bool) or expected_version < 1
    ):
        raise Invalid("expected_version must be a positive integer")
    with db.tx() as c:
        cur = c.execute("SELECT version FROM products WHERE id=?", (product_id,)).fetchone()
        if not cur:
            raise NotFound(f"Product {product_id} not found")
        if expected_version is not None and cur["version"] != expected_version:
            raise Conflict("Product was modified by someone else; reload and retry", code="stale_version",
                           current_version=cur["version"])
        if data:
            sets = ",".join(f"{k}=?" for k in data)
            try:
                c.execute(f"UPDATE products SET {sets} WHERE id=?", [*data.values(), product_id])
            except sqlite3.IntegrityError as e:
                raise Conflict(f"SKU '{data.get('sku')}' already exists", code="duplicate_sku") from e
            audit(c, actor, "update", "product", product_id, data)
        if quantity is not None:
            _set_total_quantity(c, product_id, quantity, actor, bin_id)
            audit(c, actor, "set_quantity", "product", product_id, {"target": quantity, "bin": bin_id})
        c.execute("UPDATE products SET version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?", (product_id,))
    return get_product(db, product_id)


def update_product(db, product_id, fields, actor, expected_version=None):
    return patch_product(db, product_id, fields, None, actor, expected_version)


def delete_product(db, product_id, actor):
    """Real delete. Refuses (never silently hides) when order history or reservations exist; use active=0 to archive."""
    with db.tx() as c:
        p = c.execute("SELECT * FROM products WHERE id=?", (product_id,)).fetchone()
        if not p:
            raise NotFound(f"Product {product_id} not found")
        if c.execute("SELECT 1 FROM order_items WHERE product_id=?", (product_id,)).fetchone():
            raise Conflict("Product has order history and cannot be deleted; archive it (active=0) instead",
                           code="has_order_history")
        stock = [dict(r) for r in c.execute("SELECT * FROM stock WHERE product_id=?", (product_id,))]
        for s in stock:
            if s["on_hand"]:
                c.execute("INSERT INTO stock_movements(product_id,bin_id,delta,reason,ref,actor) VALUES(?,?,?,?,?,?)",
                          (product_id, s["bin_id"], -s["on_hand"], "product_deleted", None, actor))
        c.execute("DELETE FROM products WHERE id=?", (product_id,))
        audit(c, actor, "delete", "product", product_id, {"product": dict(p), "stock": stock})


def _adjust(c, product_id, bin_id, delta, reason, ref, actor):
    if not isinstance(delta, int) or isinstance(delta, bool):
        raise Invalid("delta must be an integer")
    if not c.execute("SELECT 1 FROM products WHERE id=?", (product_id,)).fetchone():
        raise NotFound(f"Product {product_id} not found")
    if not c.execute("SELECT 1 FROM bins WHERE id=?", (bin_id,)).fetchone():
        raise NotFound(f"Bin {bin_id} not found")
    c.execute("INSERT OR IGNORE INTO stock(product_id,bin_id,on_hand,reserved) VALUES(?,?,0,0)", (product_id, bin_id))
    # Single atomic statement: can never drop below reserved (and so never below zero).
    cur = c.execute("UPDATE stock SET on_hand=on_hand+? WHERE product_id=? AND bin_id=? AND on_hand+?>=reserved",
                    (delta, product_id, bin_id, delta))
    if cur.rowcount != 1:
        raise Conflict("Insufficient unreserved stock for this adjustment", code="insufficient_stock")
    c.execute("INSERT INTO stock_movements(product_id,bin_id,delta,reason,ref,actor) VALUES(?,?,?,?,?,?)",
              (product_id, bin_id, delta, reason, ref, actor))


def _set_total_quantity(c, product_id, target, actor, preferred_bin=DEFAULT_BIN):
    """Set the product-wide on-hand total while preserving reservations in every bin."""
    rows = c.execute("SELECT bin_id,on_hand,reserved FROM stock WHERE product_id=? ORDER BY bin_id DESC",
                     (product_id,)).fetchall()
    current = sum(row["on_hand"] for row in rows)
    reserved = sum(row["reserved"] for row in rows)
    if target < reserved:
        raise Conflict("Quantity cannot be lower than reserved stock", code="insufficient_stock")
    if target >= current:
        _adjust(c, product_id, preferred_bin, target - current, "set_quantity", None, actor)
        return
    remaining = current - target
    for row in rows:
        reducible = row["on_hand"] - row["reserved"]
        take = min(remaining, reducible)
        if take:
            _adjust(c, product_id, row["bin_id"], -take, "set_quantity", None, actor)
            remaining -= take
        if not remaining:
            break
    if remaining:
        raise Conflict("Quantity cannot be lower than reserved stock", code="insufficient_stock")


def adjust_stock(db, product_id, delta, reason, actor, bin_id=DEFAULT_BIN, ref=None):
    with db.tx() as c:
        _adjust(c, product_id, bin_id, delta, reason, ref, actor)
        c.execute("UPDATE products SET version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?", (product_id,))
        audit(c, actor, "adjust_stock", "product", product_id, {"delta": delta, "reason": reason, "bin": bin_id})
    return get_product(db, product_id)


def set_quantity(db, product_id, target, actor, bin_id=DEFAULT_BIN):
    """Set the product-wide on-hand total without reducing reserved units."""
    return patch_product(db, product_id, {}, target, actor, bin_id=bin_id)


def create_warehouse_bin(db, warehouse_id, code, actor):
    with db.tx() as c:
        try:
            cur = c.execute("INSERT INTO bins(warehouse_id,code) VALUES(?,?)", (warehouse_id, code))
        except sqlite3.IntegrityError as e:
            raise Conflict("Bin exists or warehouse missing") from e
        audit(c, actor, "create", "bin", cur.lastrowid, {"code": code})
        return cur.lastrowid


def movements(db, product_id):
    return db.all("SELECT * FROM stock_movements WHERE product_id=? ORDER BY id", (product_id,))


# ---- reservations (used by orders / fulfillment) ----
def reserve(c, order_item_id, product_id, qty):
    """Allocate qty from bins with the most availability. Raises Conflict (caller's tx rolls back) if short."""
    need = qty
    bins = c.execute("SELECT bin_id, on_hand-reserved av FROM stock WHERE product_id=? AND on_hand-reserved>0 "
                     "ORDER BY av DESC, bin_id", (product_id,)).fetchall()
    for b in bins:
        take = min(need, b["av"])
        cur = c.execute("UPDATE stock SET reserved=reserved+? WHERE product_id=? AND bin_id=? AND on_hand-reserved>=?",
                        (take, product_id, b["bin_id"], take))
        if cur.rowcount == 1:
            c.execute("INSERT INTO reservations(order_item_id,product_id,bin_id,qty) VALUES(?,?,?,?)",
                      (order_item_id, product_id, b["bin_id"], take))
            c.execute("UPDATE products SET version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?", (product_id,))
            need -= take
        if not need:
            return
    raise Conflict("Insufficient stock", code="insufficient_stock", product_id=product_id)


def release_order(c, order_id, actor="system"):
    for r in c.execute("SELECT r.* FROM reservations r JOIN order_items i ON i.id=r.order_item_id WHERE i.order_id=?",
                       (order_id,)).fetchall():
        rem = r["qty"] - r["consumed_qty"] - r["released_qty"]
        if rem > 0:
            c.execute("UPDATE stock SET reserved=reserved-? WHERE product_id=? AND bin_id=?", (rem, r["product_id"], r["bin_id"]))
            c.execute("UPDATE products SET version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?", (r["product_id"],))
            c.execute("UPDATE reservations SET released_qty=released_qty+? WHERE id=?", (rem, r["id"]))
            c.execute("INSERT INTO stock_movements(product_id,bin_id,delta,reason,ref,actor) VALUES(?,?,0,'reservation_released',?,?)",
                      (r["product_id"], r["bin_id"], f"order:{order_id}", actor))


def consume(c, order_item_id, qty, ref, actor):
    """Ship qty: reduces on_hand and reserved together, oldest reservation first."""
    need = qty
    for r in c.execute("SELECT * FROM reservations WHERE order_item_id=? ORDER BY id", (order_item_id,)).fetchall():
        rem = r["qty"] - r["consumed_qty"] - r["released_qty"]
        take = min(rem, need)
        if take <= 0:
            continue
        c.execute("UPDATE stock SET on_hand=on_hand-?, reserved=reserved-? WHERE product_id=? AND bin_id=?",
                  (take, take, r["product_id"], r["bin_id"]))
        c.execute("UPDATE products SET version=version+1, updated_at=CURRENT_TIMESTAMP WHERE id=?", (r["product_id"],))
        c.execute("UPDATE reservations SET consumed_qty=consumed_qty+? WHERE id=?", (take, r["id"]))
        c.execute("INSERT INTO stock_movements(product_id,bin_id,delta,reason,ref,actor) VALUES(?,?,?,?,?,?)",
                  (r["product_id"], r["bin_id"], -take, "shipped", ref, actor))
        need -= take
    if need:
        raise Conflict("Reservation shortfall while shipping", code="reservation_shortfall")
