"""CEO gate. Consequential actions (buying postage, enabling notifications, changing live carrier settings)
require an approval row decided by the 'ceo' role. Approvals are single-use."""
from .db import audit
from .errors import ApprovalRequired, Conflict, NotFound


def request(db, action, subject, actor, max_cents=None):
    with db.tx() as c:
        cur = c.execute("INSERT INTO approvals(action,subject,max_cents,requested_by) VALUES(?,?,?,?)",
                        (action, subject, max_cents, actor))
        audit(c, actor, "request_approval", "approval", cur.lastrowid, {"action": action, "subject": subject})
        return cur.lastrowid


def decide(db, approval_id, approve, actor):
    with db.tx() as c:
        row = c.execute("SELECT * FROM approvals WHERE id=?", (approval_id,)).fetchone()
        if not row:
            raise NotFound("Approval not found")
        if row["status"] != "pending":
            raise Conflict("Approval already decided")
        c.execute("UPDATE approvals SET status=?, decided_by=? WHERE id=?",
                  ("approved" if approve else "denied", actor, approval_id))
        audit(c, actor, "decide_approval", "approval", approval_id, {"approve": approve})


def consume(c, approval_id, action, subject, cost_cents=None):
    """Inside caller's transaction: marks an approved approval as used exactly once."""
    row = c.execute("SELECT * FROM approvals WHERE id=?", (approval_id,)).fetchone() if approval_id else None
    if (not row or row["status"] != "approved" or row["action"] != action or row["subject"] != subject):
        raise ApprovalRequired(f"Approved CEO gate authorization required for {action} on {subject}")
    if row["used_at"]:
        raise ApprovalRequired("Approval has already been used")
    if cost_cents is not None and row["max_cents"] is not None and cost_cents > row["max_cents"]:
        raise ApprovalRequired("Cost exceeds approved maximum")
    c.execute("UPDATE approvals SET used_at=CURRENT_TIMESTAMP WHERE id=?", (approval_id,))


def is_approved(db, action, subject):
    return bool(db.one("SELECT 1 FROM approvals WHERE action=? AND subject=? AND status='approved'", (action, subject)))
