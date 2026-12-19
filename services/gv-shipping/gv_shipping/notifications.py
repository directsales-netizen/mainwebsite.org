"""Customer notifications are QUEUED (held) only. Sending is disabled until a CEO-gate approval for
'enable_notifications' exists AND a provider is configured. Respects per-order consent."""
from . import approvals
from .errors import ApprovalRequired, AppError

TEMPLATES = {"order_confirmation", "payment_confirmation", "order_processing", "shipment_created", "shipped",
             "out_for_delivery", "delivered", "delivery_exception", "return_initiated", "refund_completed"}


def queue(db, order_id, template):
    assert template in TEMPLATES
    with db.tx() as c:
        o = c.execute("SELECT notify_ok FROM orders WHERE id=?", (order_id,)).fetchone()
        if not o or not o["notify_ok"]:
            return False                      # no consent recorded: do not queue
        c.execute("INSERT OR IGNORE INTO notification_outbox(order_id,template) VALUES(?,?)", (order_id, template))
        return True


def dispatch_outbox(db, provider=None):
    if not approvals.is_approved(db, "enable_notifications", "global"):
        raise ApprovalRequired("CEO approval required to enable outbound notifications")
    if provider is None:
        raise AppError("No email provider configured", code="provider_not_configured", status=503)
    sent = 0
    for row in db.all("SELECT n.*, o.email FROM notification_outbox n JOIN orders o ON o.id=n.order_id WHERE n.status='held'"):
        provider.send(row["email"], row["template"])
        with db.tx() as c:
            c.execute("UPDATE notification_outbox SET status='sent' WHERE id=?", (row["id"],))
        sent += 1
    return sent
