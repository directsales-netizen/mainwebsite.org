"""Shipping rate engine. Base rates come only from (a) the business-configured rate_table or (b) a verified live carrier.
Every option states its `source`; estimates are never presented as carrier-quoted charges."""
import math

from .config import Config
from .errors import Invalid


def zone_for(cfg: Config, dest_country):
    return "domestic" if dest_country == cfg.origin_country else "international"


def billable_weight_g(parcel, cfg: Config):
    actual = parcel["weight_g"]
    vol_cm3 = parcel["length_mm"] * parcel["width_mm"] * parcel["height_mm"] / 1000
    dim = math.ceil(vol_cm3 / cfg.dim_divisor_cm3_per_kg * 1000)
    return max(actual, dim)


def build_parcel(items, cfg: Config):
    """items: [{weight_g, length_mm, width_mm, height_mm, qty}] -> one conservative parcel (stack on height)."""
    if not items:
        raise Invalid("No items to ship")
    return {"weight_g": sum(i["weight_g"] * i["qty"] for i in items) + cfg.packaging_weight_g,
            "length_mm": max(i["length_mm"] for i in items), "width_mm": max(i["width_mm"] for i in items),
            "height_mm": sum(i["height_mm"] * i["qty"] for i in items)}


def quote(db, cfg: Config, registry, parcels, dest_country, subtotal_cents):
    zone = zone_for(cfg, dest_country)
    total_billable = sum(billable_weight_g(p, cfg) for p in parcels)
    options = []
    rows = db.all("SELECT * FROM rate_table WHERE zone=? AND max_weight_g>=? ORDER BY service_code, max_weight_g",
                  (zone, total_billable))
    seen = set()
    for r in rows:
        if r["service_code"] in seen:
            continue
        seen.add(r["service_code"])
        options.append({"carrier": "manual", "service_code": r["service_code"], "service_name": r["service_name"],
                        "base_cents": r["price_cents"], "source": "manual_rate_table",
                        "est_days_min": r["est_days_min"], "est_days_max": r["est_days_max"]})
    if cfg.allow_sandbox_rates:
        for r in registry.get("sandbox").rates(parcels, cfg.origin_country, dest_country):
            options.append({"carrier": "sandbox", "service_code": r["service_code"], "service_name": r["service_name"],
                            "base_cents": r["cents"], "source": "sandbox_test_data",
                            "est_days_min": r["est_days_min"], "est_days_max": r["est_days_max"]})
    # live adapters contribute only when verified
    for st in registry.status():
        if st["live_verified"]:
            for r in registry.get(st["carrier"]).rates(parcels, cfg.origin_country, dest_country):
                options.append({"carrier": st["carrier"], "service_code": r["service_code"],
                                "service_name": r["service_name"], "base_cents": r["cents"], "source": "carrier_live",
                                "est_days_min": r.get("est_days_min"), "est_days_max": r.get("est_days_max")})
    out = []
    for o in options:
        packaging = cfg.packaging_cents * len(parcels)
        handling = cfg.handling_cents
        insurance = subtotal_cents * cfg.insurance_bp // 10000 if subtotal_cents >= cfg.insure_over_cents else 0
        markup = o["base_cents"] * cfg.markup_bp // 10000
        gross = o["base_cents"] + packaging + handling + insurance + markup
        thr = cfg.free_shipping_threshold_cents.get(zone)
        discount = gross if (thr is not None and subtotal_cents >= thr) else 0
        o.update(zone=zone, billable_weight_g=total_billable, packaging_cents=packaging, handling_cents=handling,
                 insurance_cents=insurance, markup_cents=markup, discount_cents=discount,
                 total_cents=gross - discount, is_estimate=o["source"] != "carrier_live",
                 delivery_estimate_available=o["est_days_min"] is not None)
        out.append(o)
    if not out:
        raise Invalid("No shipping service available for this destination/weight", code="no_shipping_service")
    return sorted(out, key=lambda o: o["total_cents"])
