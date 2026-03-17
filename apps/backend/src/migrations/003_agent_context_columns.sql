-- Columns required for agent context assembler

-- users: profile and preferences
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{}';

-- automations: schedule and active flag
ALTER TABLE automations
  ADD COLUMN IF NOT EXISTS schedule TEXT,
  ADD COLUMN IF NOT EXISTS action TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- goals: completion flag (target_unit = existing unit column)
ALTER TABLE goals
  ADD COLUMN IF NOT EXISTS is_completed BOOLEAN NOT NULL DEFAULT false;

-- conversation_history: allow query by user
ALTER TABLE conversation_history
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_conversation_history_user_id ON conversation_history (user_id);

-- screen_time_daily: breakdown columns
ALTER TABLE screen_time_daily
  ADD COLUMN IF NOT EXISTS social_minutes INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS productivity_minutes INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS top_app_package TEXT,
  ADD COLUMN IF NOT EXISTS top_app_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS unlock_count INTEGER;
