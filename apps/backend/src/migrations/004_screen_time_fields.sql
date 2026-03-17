ALTER TABLE screen_time_daily
  ADD COLUMN IF NOT EXISTS social_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS productivity_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS entertainment_minutes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS top_app_package TEXT,
  ADD COLUMN IF NOT EXISTS top_app_minutes INTEGER,
  ADD COLUMN IF NOT EXISTS unlock_count INTEGER,
  ADD COLUMN IF NOT EXISTS platform TEXT DEFAULT 'android'
    CHECK (platform IN ('android', 'ios'));

