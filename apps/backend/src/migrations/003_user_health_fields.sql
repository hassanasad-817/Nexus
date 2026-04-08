-- Height/weight for BMI. Run after migrations that add date_of_birth to users.
-- `age` is not a stored column — PostgreSQL rejects AGE() in GENERATED columns (not immutable).
-- Compute age in queries (see GET /user/profile) or app code.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS height_cm NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(5,1);

-- BMI is computed in application code: weight_kg / (height_cm/100)^2
