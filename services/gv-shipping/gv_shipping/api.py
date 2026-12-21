import json
import os
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import approvals, auth, fulfillment, inventory, notifications, orders, reports, returns
from .carriers import Registry
from .config import Config
from .db import DB
from .errors import AppError, Forbidden, Invalid, NotFound
from .orders import UnconfiguredPayment

MAX_BODY_BYTES = 1_048_576


class App:
    def __init__(self, db_path, cfg=None, payment=None):
        self.db = DB(db_path)
        self.cfg = cfg or Config()
        self.registry = Registry(self.db)
        self.payment = payment or UnconfiguredPayment()


def _int(v, name):
    try:
        return int(v)
    except (TypeError, ValueError):
        raise Invalid(f"{name} must be an integer")


def build_routes(app):
    db, cfg, reg = app.db, app.cfg, app.registry
    R = []

    def route(method, pattern, perm=None):
        def deco(fn):
            R.append((method, re.compile("^" + pattern + "$"), perm, fn))
            return fn
        return deco

    # ---- storefront (public, reads same inventory tables as admin) ----
    @route("GET", "/api/storefront/products")
    def sf_products(ctx):
        return [{k: p[k] for k in ("id", "sku", "name", "description", "category", "price_cents", "image_url", "available")}
                for p in inventory.list_products(db, include_inactive=False)]

    @route("POST", "/api/checkout/quote")
    def co_quote(ctx):
        return orders.quote_checkout(db, cfg, reg, ctx.body.get("items"), ctx.body.get("address"))

    @route("POST", "/api/checkout")
    def co(ctx):
        return orders.checkout(db, cfg, reg, ctx.body, ctx.headers.get("Idempotency-Key"))

    @route("GET", r"/api/track/(?P<tn>[A-Za-z0-9]+)")
    def track(ctx, tn):
        return fulfillment.public_tracking(db, tn)

    @route("POST", r"/api/webhooks/payment/(?P<oid>\d+)")
    def pay_hook(ctx, oid):
        # Body is only a pointer; the provider is asked for the truth.
        return orders.confirm_payment(db, app.payment, int(oid), ctx.body.get("payment_ref") or "")

    @route("POST", r"/api/webhooks/carrier/(?P<carrier>[a-z]+)")
    def carrier_hook(ctx, carrier):
        adapter = reg.get(carrier)
        acct = db.one("SELECT webhook_secret FROM carrier_accounts WHERE carrier=?", (carrier,))
        sig = ctx.headers.get("X-Signature", "")
        if not adapter.verify_webhook(ctx.raw, sig, (acct or {}).get("webhook_secret")):
            raise Forbidden("Invalid webhook signature")
        b = ctx.body
        return fulfillment.ingest_tracking(db, carrier, b["tracking_number"], b["event_id"], b["status"], b["occurred_at"], b)

    # ---- admin: inventory ----
    @route("GET", "/api/admin/products", "inventory.read")
    def a_list(ctx):
        q = ctx.query
        return inventory.list_products(db, q.get("q"), q.get("category"), low_stock_only=q.get("low") == "1", sort=q.get("sort", "id"))

    @route("POST", "/api/admin/products", "inventory.write")
    def a_create(ctx):
        b = dict(ctx.body)
        qty = b.pop("quantity", 0)
        return inventory.create_product(db, b, ctx.actor, qty, ctx.headers.get("Idempotency-Key"))

    @route("GET", r"/api/admin/products/(?P<pid>\d+)", "inventory.read")
    def a_get(ctx, pid):
        return inventory.get_product(db, int(pid))

    @route("PATCH", r"/api/admin/products/(?P<pid>\d+)", "inventory.write")
    def a_patch(ctx, pid):
        b = dict(ctx.body)
        ver = b.pop("expected_version", None)
        if ver is None:
            raise Invalid("expected_version is required for product updates")
        qty = b.pop("quantity", None)
        return inventory.patch_product(db, int(pid), b, qty, ctx.actor, ver)

    @route("DELETE", r"/api/admin/products/(?P<pid>\d+)", "inventory.write")
    def a_del(ctx, pid):
        inventory.delete_product(db, int(pid), ctx.actor)
        return {"deleted": int(pid)}

    @route("POST", r"/api/admin/products/(?P<pid>\d+)/adjust", "inventory.write")
    def a_adj(ctx, pid):
        return inventory.adjust_stock(db, int(pid), ctx.body.get("delta"), ctx.body.get("reason") or "manual", ctx.actor,
                                      ctx.body.get("bin_id", 1))

    @route("GET", r"/api/admin/products/(?P<pid>\d+)/movements", "inventory.read")
    def a_mov(ctx, pid):
        return inventory.movements(db, int(pid))

    # ---- admin: orders / fulfillment ----
    @route("GET", "/api/admin/orders", "orders.read")
    def o_list(ctx):
        q = ctx.query
        return orders.list_orders(db, q.get("status"), q.get("q"), q.get("sort", "id"), q.get("dir") != "asc")

    @route("GET", "/api/admin/dashboard", "orders.read")
    def dash(ctx):
        return reports.dashboard_counts(db)

    @route("GET", "/api/admin/analytics/storefront", "reports.read")
    def storefront_analytics(ctx):
        return reports.storefront_analytics(db)

    @route("GET", r"/api/admin/orders/(?P<oid>\d+)/picklist", "orders.read")
    def picklist(ctx, oid):
        return fulfillment.pick_list(db, int(oid))

    @route("POST", r"/api/admin/orders/(?P<oid>\d+)/cancel", "fulfillment.write")
    def cancel(ctx, oid):
        return orders.cancel_order(db, int(oid), ctx.actor)

    @route("POST", r"/api/admin/orders/(?P<oid>\d+)/shipments", "fulfillment.write")
    def mk_ship(ctx, oid):
        return {"shipment_id": fulfillment.create_shipment(db, int(oid), ctx.body.get("items"), ctx.body.get("packages"), ctx.actor)}

    @route("POST", r"/api/admin/shipments/(?P<sid>\d+)/label-approval", "approvals.request")
    def lab_appr(ctx, sid):
        return {"approval_id": fulfillment.request_label_approval(db, int(sid), ctx.actor, ctx.body.get("max_cents"))}

    @route("POST", r"/api/admin/shipments/(?P<sid>\d+)/label", "fulfillment.write")
    def buy(ctx, sid):
        return fulfillment.buy_label(db, reg, cfg, int(sid), ctx.body.get("carrier"), ctx.body.get("approval_id"), ctx.actor)

    @route("POST", r"/api/admin/shipments/(?P<sid>\d+)/dispatch", "fulfillment.write")
    def disp(ctx, sid):
        return fulfillment.dispatch(db, int(sid), ctx.actor, cfg.packaging_cents, cfg.handling_cents)

    @route("POST", r"/api/admin/approvals/(?P<aid>\d+)/decision", "approvals.decide")
    def decide(ctx, aid):
        approvals.decide(db, int(aid), bool(ctx.body.get("approve")), ctx.actor)
        return {"ok": True}

    @route("GET", "/api/admin/carriers", "carriers.read")
    def carriers(ctx):
        return reg.status()

    @route("GET", "/api/admin/reports/shipping", "reports.read")
    def rep(ctx):
        return reports.shipping_financials(db)

    # ---- returns ----
    @route("POST", r"/api/admin/orders/(?P<oid>\d+)/returns", "returns.write")
    def rq(ctx, oid):
        b = ctx.body
        return {"return_id": returns.request_return(db, cfg, int(oid), b.get("items"), b.get("reason"), b.get("kind", "refund"), ctx.actor)}

    @route("POST", r"/api/admin/returns/(?P<rid>\d+)/refund", "refunds.issue")
    def rf(ctx, rid):
        return returns.refund(db, app.payment, int(rid), ctx.actor, True)

    return R


class Ctx:
    pass


def make_handler(app):
    routes = build_routes(app)
    html = os.path.join(os.path.dirname(__file__), "admin.html")

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _send(self, status, obj, ctype="application/json"):
            data = obj if isinstance(obj, bytes) else json.dumps(obj, default=str).encode()
            self.send_response(status)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def _handle(self, method):
            path, _, qs = self.path.partition("?")
            if method == "GET" and path in ("/", "/admin"):
                return self._send(200, open(html, "rb").read(), "text/html; charset=utf-8")
            ctx = Ctx()
            ctx.headers, ctx.query = self.headers, dict(p.split("=", 1) for p in qs.split("&") if "=" in p)
            try:
                n = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                return self._send(400, {"error": "bad_content_length", "message": "Invalid Content-Length"})
            if n < 0:
                return self._send(400, {"error": "bad_content_length", "message": "Invalid Content-Length"})
            if n > MAX_BODY_BYTES:
                return self._send(413, {"error": "body_too_large", "message": "Request body exceeds 1 MiB"})
            ctx.raw = self.rfile.read(n) if n else b""
            if len(ctx.raw) != n:
                return self._send(400, {"error": "incomplete_body", "message": "Request body was incomplete"})
            try:
                ctx.body = json.loads(ctx.raw) if ctx.raw else {}
                if not isinstance(ctx.body, dict):
                    raise ValueError
            except ValueError:
                return self._send(400, {"error": "bad_json", "message": "Body must be a JSON object"})
            try:
                for m, rx, perm, fn in routes:
                    mt = rx.match(path)
                    if m == method and mt:
                        if perm:
                            tok = (self.headers.get("Authorization") or "").removeprefix("Bearer ").strip()
                            ctx.actor = auth.authorize(app.db, tok, perm)
                        return self._send(200, fn(ctx, **mt.groupdict()))
                raise NotFound("No such route")
            except AppError as e:
                self._send(e.status, e.to_dict())
            except KeyError as e:
                self._send(422, {"error": "invalid", "message": f"Missing field {e}"})
            except Exception as e:   # never report success on an unexpected failure
                self._send(500, {"error": "internal", "message": type(e).__name__})

        do_GET = lambda s: s._handle("GET")
        do_POST = lambda s: s._handle("POST")
        do_PATCH = lambda s: s._handle("PATCH")
        do_DELETE = lambda s: s._handle("DELETE")

    return H


def serve(app, host="127.0.0.1", port=8080):
    srv = ThreadingHTTPServer((host, port), make_handler(app))
    return srv


if __name__ == "__main__":
    a = App(os.environ.get("GV_DB", "gv.db"))
    s = serve(a, host=os.environ.get("GV_HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 8080)))
    print("serving on", s.server_address)
    s.serve_forever()
