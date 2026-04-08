-- Fix conversation_history.conversation_id NOT NULL constraint.
-- agent.service.ts inserts rows with user_id (added in migration 003)
-- but never supplies a conversation_id. Make it nullable and default to
-- gen_random_uuid() so existing inserts without it succeed.

ALTER TABLE conversation_history
  ALTER COLUMN conversation_id DROP NOT NULL,
  ALTER COLUMN conversation_id SET DEFAULT gen_random_uuid();
