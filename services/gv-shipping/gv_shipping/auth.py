import hashlib
import secrets

from .errors import Forbidden, Unauthorized

ROLE_PERMS = {
    "admin": {"inventory.read", "inventory.write", "orders.read", "fulfillment.write", "returns.write",
              "approvals.request", "carriers.read"},
    "warehouse": {"inventory.read", "inventory.write", "orders.read", "fulfillment.write", "returns.write",
                  "approvals.request"},
    "finance": {"orders.read", "reports.read", "refunds.issue"},
    # The CEO gate: only this role can decide approvals (postage purchases, notifications, live settings).
    "ceo": {"approvals.decide", "orders.read", "reports.read", "inventory.read"},
}
ROLE_PERMS["admin"].add("reports.read")


def _h(token):
    return hashlib.sha256(token.encode()).hexdigest()


def create_token(db, actor, role):
    if role not in ROLE_PERMS:
        raise ValueError(role)
    token = secrets.token_urlsafe(32)
    with db.tx() as c:
        c.execute("INSERT INTO api_tokens(token_hash,actor,role) VALUES(?,?,?)", (_h(token), actor, role))
    return token


def authorize(db, token, perm):
    """Returns the actor name; raises Unauthorized/Forbidden."""
    if not token:
        raise Unauthorized("Missing bearer token")
    row = db.one("SELECT actor, role FROM api_tokens WHERE token_hash=?", (_h(token),))
    if not row:
        raise Unauthorized("Invalid token")
    if perm not in ROLE_PERMS.get(row["role"], set()):
        raise Forbidden(f"Role '{row['role']}' lacks permission '{perm}'")
    return row["actor"]
