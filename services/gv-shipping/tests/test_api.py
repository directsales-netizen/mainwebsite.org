import http.client
import json
import os
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer

from gv_shipping import auth, inventory
from gv_shipping.api import MAX_BODY_BYTES, App, make_handler
from gv_shipping.config import Config
from tests.helpers import ADDR, FakePayment


class ApiIntegration(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory()
        self.payment = FakePayment()
        self.app = App(os.path.join(self.tempdir.name, "api.db"), Config(), self.payment)
        with self.app.db.tx() as c:
            c.execute("INSERT INTO rate_table(zone,service_code,service_name,max_weight_g,price_cents) "
                      "VALUES('domestic','STD','Standard',5000,600)")
        inventory.create_product(
            self.app.db,
            {"sku": "API-SKU", "name": "API product", "price_cents": 2000, "weight_g": 500,
             "length_mm": 200, "width_mm": 100, "height_mm": 50},
            "test",
            3,
        )
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(self.app))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.admin_token = auth.create_token(self.app.db, "test-admin", "admin")

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.tempdir.cleanup()

    def request(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection(*self.server.server_address, timeout=3)
        encoded = None if body is None else json.dumps(body).encode()
        request_headers = {"Content-Type": "application/json", **(headers or {})}
        conn.request(method, path, body=encoded, headers=request_headers)
        response = conn.getresponse()
        result = response.read()
        conn.close()
        return response.status, json.loads(result) if result else None

    def checkout(self, key):
        status, order = self.request(
            "POST",
            "/api/checkout",
            {"email": "buyer@example.test", "items": [{"sku": "API-SKU", "qty": 1}],
             "address": ADDR, "service_code": "STD"},
            {"Idempotency-Key": key},
        )
        self.assertEqual(status, 200)
        return order

    def test_checkout_payment_and_stock_flow_over_http(self):
        order = self.checkout("http-checkout")
        self.assertEqual(order["status"], "pending_payment")
        self.payment.payments["verified-ref"] = {
            "order_id": order["id"], "status": "captured", "amount_cents": order["total_cents"]
        }

        status, paid = self.request("POST", f"/api/webhooks/payment/{order['id']}", {"payment_ref": "verified-ref"})
        self.assertEqual(status, 200)
        self.assertEqual(paid["status"], "awaiting_fulfillment")
        self.assertEqual(inventory.get_product(self.app.db, 1)["reserved"], 1)

        status, repeated = self.request("POST", f"/api/webhooks/payment/{order['id']}", {"payment_ref": "verified-ref"})
        self.assertEqual(status, 200)
        self.assertEqual(repeated["paid_cents"], order["total_cents"])

    def test_payment_reference_cannot_be_used_for_another_order_over_http(self):
        first = self.checkout("first-order")
        second = self.checkout("second-order")
        self.payment.payments["first-payment"] = {
            "order_id": first["id"], "status": "captured", "amount_cents": first["total_cents"]
        }

        status, error = self.request(
            "POST", f"/api/webhooks/payment/{second['id']}", {"payment_ref": "first-payment"}
        )
        self.assertEqual(status, 409)
        self.assertEqual(error["error"], "payment_order_mismatch")
        self.assertEqual(self.app.db.one("SELECT paid_cents FROM orders WHERE id=?", (second["id"],))["paid_cents"], 0)

    def test_admin_routes_require_a_bearer_token(self):
        status, error = self.request("GET", "/api/admin/products")
        self.assertEqual(status, 401)
        self.assertEqual(error["error"], "unauthorized")

        status, products = self.request(
            "GET", "/api/admin/products", headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        self.assertEqual(status, 200)
        self.assertEqual(products[0]["sku"], "API-SKU")

    def test_request_body_size_is_bounded(self):
        conn = http.client.HTTPConnection(*self.server.server_address, timeout=3)
        conn.request("POST", "/api/checkout", body=b"", headers={"Content-Length": str(MAX_BODY_BYTES + 1)})
        response = conn.getresponse()
        payload = json.loads(response.read())
        conn.close()
        self.assertEqual(response.status, 413)
        self.assertEqual(payload["error"], "body_too_large")
