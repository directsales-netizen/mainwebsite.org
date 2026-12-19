import os
import tempfile
import unittest

from gv_shipping import auth, inventory
from gv_shipping.api import App
from gv_shipping.config import Config
from gv_shipping.orders import PaymentPort

ADDR = {"name": "Ann Lee", "line1": "1 Main St", "city": "austin", "state": "tx", "postal": "78701", "country": "us"}


class FakePayment(PaymentPort):
    """TEST DOUBLE ONLY: stands in for the merchant provider."""

    def __init__(self):
        self.payments, self.refunds = {}, []

    def verify_payment(self, ref):
        return self.payments[ref]

    def refund(self, ref, amount, idem):
        self.refunds.append((ref, amount, idem))
        return {"provider_ref": f"re_{idem}"}


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "t.db")
        self.pay = FakePayment()
        self.app = App(self.path, Config(), self.pay)
        self.db, self.cfg, self.reg = self.app.db, self.app.cfg, self.app.registry
        for z, code, name, mx, price, d0, d1 in [("domestic", "STD", "Standard", 5000, 600, 3, 6),
                                                ("domestic", "STD", "Standard", 20000, 1200, 3, 6),
                                                ("international", "INTL", "International", 20000, 3000, 7, 14)]:
            with self.db.tx() as c:
                c.execute("INSERT INTO rate_table(zone,service_code,service_name,max_weight_g,price_cents,est_days_min,est_days_max) VALUES(?,?,?,?,?,?,?)",
                          (z, code, name, mx, price, d0, d1))
        self.tok = {r: auth.create_token(self.db, r + "-user", r) for r in ("admin", "warehouse", "finance", "ceo")}

    def product(self, sku="SKU1", qty=10, price=2000, **kw):
        f = {"sku": sku, "name": sku, "price_cents": price, "weight_g": 500, "length_mm": 200, "width_mm": 100, "height_mm": 50, **kw}
        return inventory.create_product(self.db, f, "t", qty)

    def order(self, sku="SKU1", qty=1, key=None, addr=None, paid=True):
        key = key or f"k{os.urandom(4).hex()}"
        o = __import__("gv_shipping.orders", fromlist=["x"]).checkout(
            self.db, self.cfg, self.reg, {"email": "a@b.co", "items": [{"sku": sku, "qty": qty}], "address": addr or ADDR,
                                           "service_code": "STD", "notify_ok": True}, key)
        if paid:
            self.pay_order(o)
        return __import__("gv_shipping.orders", fromlist=["x"]).get_order(self.db, o["id"])

    def pay_order(self, o, amount=None, ref=None):
        from gv_shipping import orders
        ref = ref or f"pay_{o['id']}_{os.urandom(3).hex()}"
        self.pay.payments[ref] = {"order_id": o["id"], "status": "captured",
                                  "amount_cents": amount if amount is not None else o["total_cents"]}
        return orders.confirm_payment(self.db, self.pay, o["id"], ref)
