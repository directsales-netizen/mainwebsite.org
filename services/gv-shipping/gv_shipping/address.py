"""Structural address validation + normalization.

This checks required fields and country/postal formats. It does NOT prove the address is deliverable;
carrier address-verification APIs (USPS/UPS/FedEx) are required for that and are not configured.
"""
import re

from .errors import Invalid

POSTAL = {"US": r"^\d{5}(-\d{4})?$", "CA": r"^[A-Z]\d[A-Z] ?\d[A-Z]\d$", "GB": r"^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$",
          "DE": r"^\d{5}$", "FR": r"^\d{5}$", "AU": r"^\d{4}$", "MX": r"^\d{5}$"}
US_STATES = set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH "
                "OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR".split())
KNOWN = set(POSTAL) | {"JP", "NL", "ES", "IT", "SE", "IE", "NZ", "BR", "IN", "SG"}


def validate_address(addr, blocked=()):
    if not isinstance(addr, dict):
        raise Invalid("address must be an object", code="invalid_address")
    errs = {}
    out = {k: " ".join(str(addr.get(k, "")).split()) for k in ("name", "line1", "line2", "city", "state", "postal", "country")}
    out["country"] = out["country"].upper()
    for k in ("name", "line1", "city", "country"):
        if not out[k]:
            errs[k] = "required"
    cc = out["country"]
    if cc and (len(cc) != 2 or cc not in KNOWN):
        errs["country"] = "unsupported or invalid ISO country code"
    elif cc in blocked:
        errs["country"] = "shipping to this destination is not permitted"
    out["postal"] = out["postal"].upper()
    if cc in POSTAL and not re.match(POSTAL[cc], out["postal"]):
        errs["postal"] = f"invalid postal code for {cc}"
    elif cc and not out["postal"]:
        errs["postal"] = "required"
    out["state"] = out["state"].upper()
    if cc == "US" and out["state"] not in US_STATES:
        errs["state"] = "invalid US state"
    if errs:
        raise Invalid("Invalid shipping address", code="invalid_address", fields=errs)
    out["city"] = out["city"].title()
    return out
