ALTER TABLE user_admins
  ADD COLUMN role TEXT;

UPDATE user_admins
SET role = 'owner';

ALTER TABLE user_admins
  ALTER COLUMN role SET NOT NULL;

ALTER TABLE user_admins
  ADD CONSTRAINT user_admins_role_check
  CHECK (role IN ('owner', 'admin'));

CREATE TABLE user_role_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  previous_role TEXT NOT NULL CHECK (previous_role IN ('player', 'admin', 'owner')),
  new_role TEXT NOT NULL CHECK (new_role IN ('player', 'admin', 'owner')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX user_role_audit_logs_target_created_idx
  ON user_role_audit_logs (target_user_id, created_at DESC, id DESC);

CREATE INDEX user_role_audit_logs_actor_created_idx
  ON user_role_audit_logs (actor_user_id, created_at DESC, id DESC);
