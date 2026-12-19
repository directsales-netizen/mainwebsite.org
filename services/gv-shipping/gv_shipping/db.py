"""SQLite persistence. All money is integer cents. The database is the only source of truth."""
import json
import sqlite3
import threading
from contextlib import contextmanager

SCHEMA = """
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK(price_cents>=0), image_url TEXT NOT NULL DEFAULT '',
  weight_g INTEGER NOT NULL DEFAULT 0 CHECK(weight_g>=0),
  length_mm INTEGER NOT NULL DEFAULT 0, width_mm INTEGER NOT NULL DEFAULT 0, height_mm INTEGER NOT NULL DEFAULT 0,
  restricted_countries TEXT NOT NULL DEFAULT '', low_stock_threshold INTEGER NOT NULL DEFAULT 5,
  active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS warehouses(id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bins(id INTEGER PRIMARY KEY, warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  code TEXT NOT NULL, UNIQUE(warehouse_id, code));
CREATE TABLE IF NOT EXISTS stock(
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  bin_id INTEGER NOT NULL REFERENCES bins(id),
  on_hand INTEGER NOT NULL DEFAULT 0 CHECK(on_hand>=0), reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved>=0),
  CHECK(reserved<=on_hand), PRIMARY KEY(product_id, bin_id));
CREATE TABLE IF NOT EXISTS stock_movements(id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL, bin_id INTEGER,
  delta INTEGER NOT NULL, reason TEXT NOT NULL, ref TEXT, actor TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL,
  entity TEXT NOT NULL, entity_id TEXT, detail TEXT, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS idempotency(scope TEXT NOT NULL, key TEXT NOT NULL, result TEXT NOT NULL,
  PRIMARY KEY(scope,key));
CREATE TABLE IF NOT EXISTS api_tokens(token_hash TEXT PRIMARY KEY, actor TEXT NOT NULL, role TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, status TEXT NOT NULL, email TEXT NOT NULL,
  address TEXT NOT NULL, subtotal_cents INTEGER NOT NULL, shipping_cents INTEGER NOT NULL,
  shipping_service TEXT NOT NULL, shipping_quote TEXT NOT NULL, total_cents INTEGER NOT NULL,
  paid_cents INTEGER NOT NULL DEFAULT 0, refunded_cents INTEGER NOT NULL DEFAULT 0, refund_due_cents INTEGER NOT NULL DEFAULT 0,
  notify_ok INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
  product_id INTEGER NOT NULL REFERENCES products(id), sku TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty>0),
  unit_price_cents INTEGER NOT NULL, shipped_qty INTEGER NOT NULL DEFAULT 0, returned_qty INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS reservations(id INTEGER PRIMARY KEY, order_item_id INTEGER NOT NULL REFERENCES order_items(id),
  product_id INTEGER NOT NULL, bin_id INTEGER NOT NULL REFERENCES bins(id), qty INTEGER NOT NULL,
  consumed_qty INTEGER NOT NULL DEFAULT 0, released_qty INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS payments(payment_ref TEXT PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
  amount_cents INTEGER NOT NULL, status TEXT NOT NULL, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS rate_table(id INTEGER PRIMARY KEY, zone TEXT NOT NULL, service_code TEXT NOT NULL,
  service_name TEXT NOT NULL, max_weight_g INTEGER NOT NULL, price_cents INTEGER NOT NULL, est_days_min INTEGER, est_days_max INTEGER);
CREATE TABLE IF NOT EXISTS carrier_accounts(id INTEGER PRIMARY KEY, carrier TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL CHECK(mode IN('sandbox','live')), verified_at TEXT, webhook_secret TEXT);
CREATE TABLE IF NOT EXISTS shipments(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL, carrier TEXT, service_code TEXT, tracking_number TEXT UNIQUE,
  dispatched INTEGER NOT NULL DEFAULT 0, promised_date TEXT, delivered_at TEXT, kind TEXT NOT NULL DEFAULT 'outbound',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS shipment_items(id INTEGER PRIMARY KEY, shipment_id INTEGER NOT NULL REFERENCES shipments(id),
  order_item_id INTEGER NOT NULL REFERENCES order_items(id), qty INTEGER NOT NULL CHECK(qty>0));
CREATE TABLE IF NOT EXISTS packages(id INTEGER PRIMARY KEY, shipment_id INTEGER NOT NULL REFERENCES shipments(id),
  weight_g INTEGER NOT NULL, length_mm INTEGER NOT NULL, width_mm INTEGER NOT NULL, height_mm INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS labels(id INTEGER PRIMARY KEY, shipment_id INTEGER NOT NULL REFERENCES shipments(id),
  status TEXT NOT NULL CHECK(status IN('pending','active','voided','failed')), carrier TEXT NOT NULL,
  tracking_number TEXT, cost_cents INTEGER, is_sandbox INTEGER NOT NULL, valid_postage INTEGER NOT NULL DEFAULT 0,
  label_data TEXT, approval_id INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS one_live_label ON labels(shipment_id) WHERE status IN('pending','active');
CREATE TABLE IF NOT EXISTS shipping_costs(id INTEGER PRIMARY KEY, shipment_id INTEGER NOT NULL REFERENCES shipments(id),
  kind TEXT NOT NULL CHECK(kind IN('estimated','actual')), category TEXT NOT NULL, cents INTEGER NOT NULL,
  is_sandbox INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS tracking_events(id INTEGER PRIMARY KEY, shipment_id INTEGER NOT NULL REFERENCES shipments(id),
  carrier TEXT NOT NULL, event_id TEXT NOT NULL, status TEXT NOT NULL, occurred_at TEXT NOT NULL, raw TEXT,
  UNIQUE(carrier,event_id));
CREATE TABLE IF NOT EXISTS approvals(id INTEGER PRIMARY KEY, action TEXT NOT NULL, subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','denied')),
  max_cents INTEGER, requested_by TEXT NOT NULL, decided_by TEXT, used_at TEXT, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS returns(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
  kind TEXT NOT NULL CHECK(kind IN('refund','exchange')), status TEXT NOT NULL, reason TEXT,
  return_shipping_charge_cents INTEGER NOT NULL DEFAULT 0, refund_cents INTEGER NOT NULL DEFAULT 0,
  shipment_id INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS return_items(id INTEGER PRIMARY KEY, return_id INTEGER NOT NULL REFERENCES returns(id),
  order_item_id INTEGER NOT NULL REFERENCES order_items(id), qty INTEGER NOT NULL CHECK(qty>0), condition TEXT);
CREATE TABLE IF NOT EXISTS refunds(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, return_id INTEGER,
  amount_cents INTEGER NOT NULL, provider_ref TEXT, idem_key TEXT NOT NULL UNIQUE, actor TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS notification_outbox(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, template TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'held', at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(order_id, template));
"""


class DB:
    def __init__(self, path):
        self.path = path
        self._local = threading.local()
        c = self.conn()
        c.executescript(SCHEMA)
        with self.tx() as c:
            c.execute("INSERT OR IGNORE INTO warehouses(id,code,name) VALUES(1,'MAIN','Main warehouse')")
            c.execute("INSERT OR IGNORE INTO bins(id,warehouse_id,code) VALUES(1,1,'DEFAULT')")

    def conn(self):
        c = getattr(self._local, "c", None)
        if c is None:
            c = sqlite3.connect(self.path, isolation_level=None, timeout=10)
            c.row_factory = sqlite3.Row
            c.execute("PRAGMA foreign_keys=ON")
            c.execute("PRAGMA journal_mode=WAL")
            self._local.c, self._local.depth = c, 0
        return c

    @contextmanager
    def tx(self):
        c = self.conn()
        depth = self._local.depth
        name = f"sp{depth}"
        c.execute("BEGIN IMMEDIATE" if depth == 0 else f"SAVEPOINT {name}")
        self._local.depth += 1
        try:
            yield c
        except BaseException:
            self._local.depth -= 1
            c.execute("ROLLBACK" if depth == 0 else f"ROLLBACK TO {name}")
            if depth:
                c.execute(f"RELEASE {name}")
            raise
        else:
            self._local.depth -= 1
            c.execute("COMMIT" if depth == 0 else f"RELEASE {name}")

    def all(self, sql, args=()):
        return [dict(r) for r in self.conn().execute(sql, args).fetchall()]

    def one(self, sql, args=()):
        r = self.conn().execute(sql, args).fetchone()
        return dict(r) if r else None


def audit(c, actor, action, entity, entity_id=None, detail=None):
    c.execute("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES(?,?,?,?,?)",
              (actor, action, entity, str(entity_id) if entity_id is not None else None,
               json.dumps(detail, default=str) if detail is not None else None))
