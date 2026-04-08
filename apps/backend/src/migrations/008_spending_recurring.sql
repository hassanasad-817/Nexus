-- Add is_recurring flag to spending_records for subscription detection.
-- Referenced by query_finance 'subscriptions' handler.

ALTER TABLE spending_records
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT FALSE;

-- Partial index for efficient recurring-only queries
CREATE INDEX IF NOT EXISTS idx_sr_recurring
  ON spending_records (user_id, is_recurring)
  WHERE is_recurring = TRUE;
