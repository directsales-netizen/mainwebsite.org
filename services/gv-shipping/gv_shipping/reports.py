"""Financial & fulfillment reporting. Estimated vs actual costs are always separated; sandbox costs are never
mixed into real carrier charges."""


def shipping_financials(db):
    rev = db.one("SELECT COALESCE(SUM(shipping_cents),0) v, COUNT(*) n FROM orders WHERE paid_cents>=total_cents AND total_cents>0")
    def s(kind, cat=None, sandbox=0):
        sql = "SELECT COALESCE(SUM(cents),0) v FROM shipping_costs WHERE kind=? AND is_sandbox=?"
        a = [kind, sandbox]
        if cat:
            sql += " AND category=?"
            a.append(cat)
        return db.one(sql, a)["v"]
    actual_postage, packaging, handling = s("actual", "postage"), s("actual", "packaging"), s("actual", "handling")
    ret = db.one("SELECT COALESCE(SUM(return_shipping_charge_cents),0) v FROM returns")["v"]
    n = rev["n"]
    return {
        "shipping_revenue_cents": rev["v"], "paid_orders": n,
        "actual_postage_cents": actual_postage, "actual_postage_basis": "non-sandbox carrier charges only",
        "sandbox_postage_cents_excluded": s("actual", "postage", 1),
        "estimated_postage_cents": s("estimated", "postage"),
        "packaging_cents": packaging, "handling_cents": handling,
        "return_shipping_charged_to_customers_cents": ret,
        "shipping_profit_loss_cents": rev["v"] - actual_postage - packaging - handling,
        "profit_is_complete": None if n == 0 else bool(actual_postage or not db.one("SELECT 1 FROM shipments WHERE dispatched=1")),
        "avg_shipping_revenue_per_order_cents": (rev["v"] // n) if n else None,
        "carrier_performance": db.all(
            "SELECT carrier, COUNT(*) shipments, SUM(status='delivered') delivered, "
            "SUM(status='delivered' AND promised_date IS NOT NULL AND delivered_at<=promised_date) on_time, "
            "SUM(promised_date IS NOT NULL) with_promise FROM shipments WHERE carrier IS NOT NULL GROUP BY carrier"),
    }


def dashboard_counts(db):
    return {r["status"]: r["n"] for r in db.all("SELECT status, COUNT(*) n FROM orders GROUP BY status")} | \
           {"shipments_" + r["status"]: r["n"] for r in db.all("SELECT status, COUNT(*) n FROM shipments GROUP BY status")}


def storefront_analytics(db):
    """Commerce and catalog metrics from persisted records; no traffic metrics are fabricated."""
    catalog = db.one(
        "SELECT COUNT(*) total, COALESCE(SUM(active=1),0) published, "
        "COALESCE(SUM(active=0),0) archived FROM products"
    )
    stock = db.one(
        "SELECT COALESCE(SUM(on_hand),0) on_hand, COALESCE(SUM(reserved),0) reserved, "
        "COALESCE(SUM(on_hand-reserved),0) available FROM stock"
    )
    low_stock = db.one(
        "SELECT COUNT(*) n FROM products p LEFT JOIN "
        "(SELECT product_id,SUM(on_hand-reserved) available FROM stock GROUP BY product_id) s "
        "ON s.product_id=p.id WHERE p.active=1 AND COALESCE(s.available,0)<=p.low_stock_threshold"
    )
    order_summary = db.one(
        "SELECT COUNT(*) total, COALESCE(SUM(paid_cents>0),0) with_payment, "
        "COALESCE(SUM(paid_cents),0) captured_cents, COALESCE(SUM(refunded_cents),0) refunded_cents "
        "FROM orders"
    )
    order_statuses = {
        row["status"]: row["count"]
        for row in db.all("SELECT status,COUNT(*) count FROM orders GROUP BY status ORDER BY status")
    }
    categories = db.all(
        "SELECT CASE WHEN category='' THEN 'Uncategorized' ELSE category END name,COUNT(*) products "
        "FROM products WHERE active=1 GROUP BY category ORDER BY products DESC,name LIMIT 8"
    )
    top_products = db.all(
        "SELECT i.sku,p.name,SUM(i.qty) ordered,SUM(i.shipped_qty) shipped "
        "FROM order_items i JOIN products p ON p.id=i.product_id "
        "GROUP BY i.product_id,i.sku,p.name ORDER BY ordered DESC,p.name LIMIT 5"
    )
    recent_orders = db.all(
        "SELECT id,status,total_cents,paid_cents,created_at FROM orders ORDER BY id DESC LIMIT 8"
    )
    return {
        "catalog": {**catalog, **stock, "low_stock": low_stock["n"]},
        "orders": {**order_summary, "statuses": order_statuses},
        "categories": categories,
        "top_products": top_products,
        "recent_orders": recent_orders,
        "traffic_analytics_available": False,
    }
