from dataclasses import dataclass, field


@dataclass
class Config:
    origin_country: str = "US"
    origin_postal: str = "10001"
    dim_divisor_cm3_per_kg: int = 5000
    packaging_cents: int = 75
    packaging_weight_g: int = 100
    handling_cents: int = 150
    insurance_bp: int = 100            # 1% of declared value
    insure_over_cents: int = 10000
    markup_bp: int = 0
    free_shipping_threshold_cents: dict = field(default_factory=lambda: {"domestic": 7500})
    return_window_days: int = 30
    allow_sandbox_rates: bool = False  # sandbox carrier rates are test data; never offered to customers by default
    blocked_countries: tuple = ("KP", "IR", "SY", "CU")
