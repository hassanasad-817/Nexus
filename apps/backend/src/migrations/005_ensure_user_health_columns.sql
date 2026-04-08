-- Idempotent patch for DBs missing height/weight on users.
-- Safe to run multiple times.
-- Note: `age` is not stored — it is computed in SQL in GET /user/profile (AGE() is not immutable, so PG rejects it as a GENERATED column).

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS height_cm NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(5,1);
