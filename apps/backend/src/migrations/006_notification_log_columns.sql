-- Add automation_id and status columns to notification_log.
-- Required by automation.controller.ts (/:id/runs query) and
-- agent tools (send_notification_now).

ALTER TABLE notification_log
  ADD COLUMN IF NOT EXISTS automation_id UUID
    REFERENCES automations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'delivered'
    CHECK (status IN ('delivered', 'failed', 'pending'));

-- Index for automation run-history queries (partial — only rows linked to an automation)
CREATE INDEX IF NOT EXISTS idx_nl_automation
  ON notification_log (automation_id)
  WHERE automation_id IS NOT NULL;
