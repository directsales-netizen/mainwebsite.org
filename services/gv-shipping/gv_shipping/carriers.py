"""Carrier adapter architecture.

Honesty rules enforced here:
* Only adapters whose carrier account is mode='live' AND verified_at is set may quote/buy live postage.
* SandboxCarrier output is always flagged is_sandbox/valid_postage=False. It is test data, never real postage.
* USPS/UPS/FedEx/DHL adapters are declared with their required credentials but are NOT implemented/verified:
  they raise CarrierNotConfigured. Nothing is fabricated.
"""
import hashlib
import hmac
import time

from .errors import CarrierError, CarrierNotConfigured


class CarrierAdapter:
    name = "base"
    is_sandbox = False
    required_credentials = ()

    def rates(self, parcels, origin, dest):            # -> [{service_code, service_name, cents, est_days_min, est_days_max}]
        raise NotImplementedError

    def buy_label(self, shipment, parcels, service_code, idem_key):   # -> {tracking_number, cost_cents, label_data}
        raise NotImplementedError

    def void_label(self, tracking_number):
        raise NotImplementedError

    def verify_webhook(self, body: bytes, signature: str, secret: str) -> bool:
        if not secret or not signature:
            return False
        good = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(good, signature)


class UnimplementedLiveCarrier(CarrierAdapter):
    def __init__(self, name, required_credentials):
        self.name, self.required_credentials = name, required_credentials

    def _fail(self, *a, **k):
        raise CarrierNotConfigured(
            f"{self.name} live integration is not implemented/verified. Needs credentials: "
            f"{', '.join(self.required_credentials)} and authenticated connectivity verification.",
            carrier=self.name)

    rates = buy_label = void_label = _fail


class SandboxCarrier(CarrierAdapter):
    """Deterministic test double. Labels it returns are NOT valid postage."""
    name = "sandbox"
    is_sandbox = True

    def __init__(self):
        self.calls = 0
        self.fail_next = []   # list of exceptions to raise (for failure testing)

    def rates(self, parcels, origin, dest):
        kg = sum(p["weight_g"] for p in parcels) / 1000
        return [{"service_code": "SBX_GROUND", "service_name": "Sandbox Ground", "cents": int(500 + 150 * kg),
                 "est_days_min": 3, "est_days_max": 5}]

    def buy_label(self, shipment, parcels, service_code, idem_key):
        self.calls += 1
        if self.fail_next:
            raise self.fail_next.pop(0)
        digest = hashlib.sha256(f"{shipment['id']}:{idem_key}".encode()).hexdigest()[:12].upper()
        return {"tracking_number": f"SBX{digest}", "cost_cents": int(500 + 150 * sum(p['weight_g'] for p in parcels) / 1000),
                "label_data": "SANDBOX LABEL - NOT VALID POSTAGE"}

    def void_label(self, tracking_number):
        return True


class Registry:
    def __init__(self, db):
        self.db = db
        self.adapters = {
            "sandbox": SandboxCarrier(),
            "usps": UnimplementedLiveCarrier("USPS", ("USPS_CLIENT_ID", "USPS_CLIENT_SECRET", "USPS_CRID", "USPS_MID")),
            "ups": UnimplementedLiveCarrier("UPS", ("UPS_CLIENT_ID", "UPS_CLIENT_SECRET", "UPS_ACCOUNT_NUMBER")),
            "fedex": UnimplementedLiveCarrier("FedEx", ("FEDEX_API_KEY", "FEDEX_SECRET", "FEDEX_ACCOUNT_NUMBER")),
            "dhl": UnimplementedLiveCarrier("DHL", ("DHL_API_KEY", "DHL_API_SECRET", "DHL_ACCOUNT_NUMBER")),
        }

    def get(self, name):
        if name not in self.adapters:
            raise CarrierNotConfigured(f"Unknown carrier '{name}'")
        return self.adapters[name]

    def status(self):
        out = []
        for n, a in self.adapters.items():
            acct = self.db.one("SELECT mode, verified_at FROM carrier_accounts WHERE carrier=?", (n,))
            out.append({"carrier": n, "sandbox": a.is_sandbox, "account": acct,
                        "live_verified": bool(acct and acct["mode"] == "live" and acct["verified_at"] and not a.is_sandbox
                                              and not isinstance(a, UnimplementedLiveCarrier)),
                        "required_credentials": list(a.required_credentials)})
        return out


def with_retries(fn, attempts=3, base_delay=0.2, sleep=time.sleep):
    """Retry only retryable CarrierErrors, with exponential backoff (honors retry_after if supplied)."""
    for i in range(attempts):
        try:
            return fn()
        except CarrierError as e:
            if not e.retryable or i == attempts - 1:
                raise
            sleep(e.extra.get("retry_after") or base_delay * (2 ** i))
