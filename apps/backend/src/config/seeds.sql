-- Seed app_categories (run after 001_initial_schema.sql)
-- Idempotent: insert only if not present (by label)

INSERT INTO app_categories (label, bucket, goal_domains)
VALUES
  ('Social Media', 'social', ARRAY[]::goal_domain[]),
  ('Productivity', 'productivity', ARRAY['productivity']::goal_domain[]),
  ('Entertainment', 'entertainment', ARRAY[]::goal_domain[]),
  ('Games', 'entertainment', ARRAY[]::goal_domain[]),
  ('Health & Fitness', 'health', ARRAY['health']::goal_domain[]),
  ('Education', 'productivity', ARRAY['productivity']::goal_domain[]),
  ('News', 'other', ARRAY['productivity']::goal_domain[]),
  ('Communication', 'social', ARRAY[]::goal_domain[]),
  ('Finance', 'other', ARRAY['finance']::goal_domain[]),
  ('Other', 'other', ARRAY[]::goal_domain[])
ON CONFLICT (label) DO NOTHING;
