-- Additive migration: yearly counters for formal plan-request references.
-- Creates a NEW table only. Existing purchase rows stay in manual_purchases.

CREATE TABLE IF NOT EXISTS purchase_reference_counters (
  year INTEGER PRIMARY KEY,
  next_value INTEGER NOT NULL
);
