-- Nexus PostgreSQL initial schema
-- Enums (match shared-types)
CREATE TYPE subscription_tier AS ENUM ('free', 'pro', 'team');
CREATE TYPE active_domain AS ENUM ('health', 'finance', 'productivity', 'news');
CREATE TYPE goal_domain AS ENUM ('health', 'finance', 'productivity');
CREATE TYPE session_type AS ENUM ('sleep', 'workout', 'deep_work', 'commute');
CREATE TYPE session_source AS ENUM ('device_detected', 'healthkit', 'health_connect', 'user_manual');
CREATE TYPE place_type AS ENUM ('home', 'work', 'gym', 'transit', 'dining', 'retail', 'medical', 'other');
CREATE TYPE spending_category AS ENUM ('dining', 'groceries', 'transport', 'entertainment', 'subscriptions', 'utilities', 'health', 'shopping', 'other');
CREATE TYPE automation_type AS ENUM ('scheduled', 'triggered', 'chain');
CREATE TYPE automation_status AS ENUM ('success', 'failed', 'skipped');
CREATE TYPE notification_type AS ENUM ('briefing', 'automation', 'suggestion', 'alert', 'urgent');
CREATE TYPE app_bucket AS ENUM ('productivity', 'health', 'entertainment', 'social', 'other');
CREATE TYPE platform AS ENUM ('android', 'ios');

-- Trigger: set updated_at to now()
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- users
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  subscription_tier subscription_tier NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro', 'team')),
  active_domain active_domain NOT NULL DEFAULT 'health' CHECK (active_domain IN ('health', 'finance', 'productivity', 'news')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER users_touch_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_users_email ON users (email);
CREATE INDEX idx_users_active_domain ON users (active_domain);

-- -----------------------------------------------------------------------------
-- device_tokens
-- -----------------------------------------------------------------------------
CREATE TABLE device_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform platform NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_device_tokens_token ON device_tokens (token);
CREATE INDEX idx_device_tokens_user_id ON device_tokens (user_id);

-- -----------------------------------------------------------------------------
-- goals
-- -----------------------------------------------------------------------------
CREATE TABLE goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  domain goal_domain NOT NULL CHECK (domain IN ('health', 'finance', 'productivity')),
  title TEXT NOT NULL,
  target_value NUMERIC NOT NULL,
  current_value NUMERIC NOT NULL DEFAULT 0,
  unit TEXT,
  deadline DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER goals_touch_updated_at
  BEFORE UPDATE ON goals
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_goals_user_id ON goals (user_id);
CREATE INDEX idx_goals_domain ON goals (domain);
-- Partial indexes cannot use current_date() — it is STABLE, not IMMUTABLE (PostgreSQL requirement).
CREATE INDEX idx_goals_user_deadline ON goals (user_id, deadline);

-- -----------------------------------------------------------------------------
-- automations
-- -----------------------------------------------------------------------------
CREATE TABLE automations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type automation_type NOT NULL CHECK (type IN ('scheduled', 'triggered', 'chain')),
  name TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  last_run_at TIMESTAMPTZ,
  last_status automation_status CHECK (last_status IS NULL OR last_status IN ('success', 'failed', 'skipped')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER automations_touch_updated_at
  BEFORE UPDATE ON automations
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_automations_user_id ON automations (user_id);
CREATE INDEX idx_automations_type ON automations (type);

-- -----------------------------------------------------------------------------
-- notification_log
-- -----------------------------------------------------------------------------
CREATE TABLE notification_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notification_log_user_id ON notification_log (user_id);
CREATE INDEX idx_notification_log_created_at ON notification_log (created_at DESC);

-- -----------------------------------------------------------------------------
-- activity_sessions
-- -----------------------------------------------------------------------------
CREATE TABLE activity_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  session_type session_type NOT NULL CHECK (session_type IN ('sleep', 'workout', 'deep_work', 'commute')),
  source session_source NOT NULL CHECK (source IN ('device_detected', 'healthkit', 'health_connect', 'user_manual')),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT activity_sessions_ended_after_start CHECK (ended_at > started_at)
);

CREATE TRIGGER activity_sessions_touch_updated_at
  BEFORE UPDATE ON activity_sessions
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_activity_sessions_user_id ON activity_sessions (user_id);
CREATE INDEX idx_activity_sessions_started_at ON activity_sessions (started_at);
CREATE INDEX idx_activity_sessions_session_type ON activity_sessions (session_type);

-- -----------------------------------------------------------------------------
-- location_visits
-- -----------------------------------------------------------------------------
CREATE TABLE location_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  place_type place_type NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  latitude NUMERIC,
  longitude NUMERIC,
  duration_seconds BIGINT GENERATED ALWAYS AS (EXTRACT(EPOCH FROM (ended_at - started_at))::BIGINT) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER location_visits_touch_updated_at
  BEFORE UPDATE ON location_visits
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_location_visits_user_id ON location_visits (user_id);
CREATE INDEX idx_location_visits_started_at ON location_visits (started_at);
CREATE INDEX idx_location_visits_place_type ON location_visits (place_type);

-- -----------------------------------------------------------------------------
-- device_telemetry (partitioned by RANGE on recorded_at)
-- -----------------------------------------------------------------------------
CREATE TABLE device_telemetry (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  platform platform NOT NULL,
  screen_on_minutes INTEGER NOT NULL DEFAULT 0,
  battery_level_start NUMERIC,
  battery_level_end NUMERIC,
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, recorded_at)
) PARTITION BY RANGE (recorded_at);

-- 2026 monthly partitions
CREATE TABLE device_telemetry_2026_01 PARTITION OF device_telemetry FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE device_telemetry_2026_02 PARTITION OF device_telemetry FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE device_telemetry_2026_03 PARTITION OF device_telemetry FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
CREATE TABLE device_telemetry_2026_04 PARTITION OF device_telemetry FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE device_telemetry_2026_05 PARTITION OF device_telemetry FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE device_telemetry_2026_06 PARTITION OF device_telemetry FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE device_telemetry_2026_07 PARTITION OF device_telemetry FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE device_telemetry_2026_08 PARTITION OF device_telemetry FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE device_telemetry_2026_09 PARTITION OF device_telemetry FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE device_telemetry_2026_10 PARTITION OF device_telemetry FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
CREATE TABLE device_telemetry_2026_11 PARTITION OF device_telemetry FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE device_telemetry_2026_12 PARTITION OF device_telemetry FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE INDEX idx_device_telemetry_user_id ON device_telemetry (user_id);
CREATE INDEX idx_device_telemetry_recorded_at ON device_telemetry (recorded_at);

-- -----------------------------------------------------------------------------
-- spending_records
-- -----------------------------------------------------------------------------
CREATE TABLE spending_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  amount_cents BIGINT NOT NULL,
  category spending_category NOT NULL CHECK (category IN ('dining', 'groceries', 'transport', 'entertainment', 'subscriptions', 'utilities', 'health', 'shopping', 'other')),
  merchant TEXT,
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER spending_records_touch_updated_at
  BEFORE UPDATE ON spending_records
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_spending_records_user_id ON spending_records (user_id);
CREATE INDEX idx_spending_records_recorded_at ON spending_records (recorded_at);
CREATE INDEX idx_spending_records_category ON spending_records (category);

-- -----------------------------------------------------------------------------
-- conversation_history (messages)
-- -----------------------------------------------------------------------------
CREATE TABLE conversation_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL DEFAULT '',
  tool_calls JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_conversation_history_conversation_id ON conversation_history (conversation_id);
CREATE INDEX idx_conversation_history_created_at ON conversation_history (created_at);

-- -----------------------------------------------------------------------------
-- user_daily_stats (composite PK)
-- -----------------------------------------------------------------------------
CREATE TABLE user_daily_stats (
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  stat_date DATE NOT NULL,
  stats JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, stat_date)
);

CREATE TRIGGER user_daily_stats_touch_updated_at
  BEFORE UPDATE ON user_daily_stats
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_user_daily_stats_stat_date ON user_daily_stats (stat_date);

-- -----------------------------------------------------------------------------
-- user_weekly_stats (composite PK)
-- -----------------------------------------------------------------------------
CREATE TABLE user_weekly_stats (
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  stats JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_start)
);

CREATE TRIGGER user_weekly_stats_touch_updated_at
  BEFORE UPDATE ON user_weekly_stats
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_user_weekly_stats_week_start ON user_weekly_stats (week_start);

-- -----------------------------------------------------------------------------
-- screen_time_daily (composite PK)
-- -----------------------------------------------------------------------------
CREATE TABLE screen_time_daily (
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  stat_date DATE NOT NULL,
  total_minutes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, stat_date)
);

CREATE TRIGGER screen_time_daily_touch_updated_at
  BEFORE UPDATE ON screen_time_daily
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_screen_time_daily_stat_date ON screen_time_daily (stat_date);

-- -----------------------------------------------------------------------------
-- app_categories (seed data in seeds.sql)
-- -----------------------------------------------------------------------------
CREATE TABLE app_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL UNIQUE,
  bucket app_bucket NOT NULL,
  goal_domains goal_domain[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER app_categories_touch_updated_at
  BEFORE UPDATE ON app_categories
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_app_categories_bucket ON app_categories (bucket);

-- -----------------------------------------------------------------------------
-- app_usage_sessions
-- -----------------------------------------------------------------------------
CREATE TABLE app_usage_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  app_bucket app_bucket NOT NULL,
  package_name TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER app_usage_sessions_touch_updated_at
  BEFORE UPDATE ON app_usage_sessions
  FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();

CREATE INDEX idx_app_usage_sessions_user_id ON app_usage_sessions (user_id);
CREATE INDEX idx_app_usage_sessions_started_at ON app_usage_sessions (started_at);
CREATE INDEX idx_app_usage_sessions_app_bucket ON app_usage_sessions (app_bucket);

-- -----------------------------------------------------------------------------
-- app_usage_goal_links (junction, composite PK)
-- -----------------------------------------------------------------------------
CREATE TABLE app_usage_goal_links (
  app_usage_session_id UUID NOT NULL REFERENCES app_usage_sessions (id) ON DELETE CASCADE,
  goal_id UUID NOT NULL REFERENCES goals (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (app_usage_session_id, goal_id)
);

CREATE INDEX idx_app_usage_goal_links_goal_id ON app_usage_goal_links (goal_id);

-- -----------------------------------------------------------------------------
-- ios_screen_events
-- -----------------------------------------------------------------------------
CREATE TABLE ios_screen_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB,
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ios_screen_events_user_id ON ios_screen_events (user_id);
CREATE INDEX idx_ios_screen_events_recorded_at ON ios_screen_events (recorded_at);

-- -----------------------------------------------------------------------------
-- Materialized view: mv_weekly_stats (sleep minutes, screen minutes, CORR)
-- -----------------------------------------------------------------------------
CREATE MATERIALIZED VIEW mv_weekly_stats AS
SELECT
  u.user_id,
  u.week_start,
  u.sleep_minutes,
  COALESCE(s.total_minutes, 0) AS screen_minutes,
  CORR(u.sleep_minutes, COALESCE(s.total_minutes, 0)) OVER (
    PARTITION BY u.user_id
    ORDER BY u.week_start
    ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS corr_sleep_screen
FROM (
  SELECT
    user_id,
    date_trunc('week', started_at)::DATE AS week_start,
    SUM(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60)::NUMERIC AS sleep_minutes
  FROM activity_sessions
  WHERE session_type = 'sleep'
  GROUP BY user_id, date_trunc('week', started_at)::DATE
) u
LEFT JOIN (
  SELECT
    user_id,
    date_trunc('week', stat_date::TIMESTAMPTZ)::DATE AS week_start,
    SUM(total_minutes) AS total_minutes
  FROM screen_time_daily
  GROUP BY user_id, date_trunc('week', stat_date::TIMESTAMPTZ)::DATE
) s ON u.user_id = s.user_id AND u.week_start = s.week_start;

CREATE UNIQUE INDEX idx_mv_weekly_stats_pkey ON mv_weekly_stats (user_id, week_start);
