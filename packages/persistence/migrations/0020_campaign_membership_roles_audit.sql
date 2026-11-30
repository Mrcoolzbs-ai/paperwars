ALTER TABLE campaign_memberships
  ADD COLUMN role TEXT NOT NULL DEFAULT 'member';

WITH ranked_members AS (
  SELECT campaign_id, user_id,
         ROW_NUMBER() OVER (PARTITION BY campaign_id ORDER BY joined_at, user_id) AS position
  FROM campaign_memberships
  WHERE status = 'active'
)
UPDATE campaign_memberships AS membership
SET role = 'owner'
FROM ranked_members AS ranked
WHERE ranked.campaign_id = membership.campaign_id
  AND ranked.user_id = membership.user_id
  AND ranked.position = 1;

ALTER TABLE campaign_memberships
  ADD CONSTRAINT campaign_memberships_role_check
    CHECK (role IN ('owner', 'admin', 'member'));

CREATE UNIQUE INDEX campaign_memberships_single_active_owner_unique
  ON campaign_memberships (campaign_id)
  WHERE status = 'active' AND role = 'owner';

CREATE TABLE campaign_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT campaign_audit_logs_action_length_check
    CHECK (char_length(action) BETWEEN 1 AND 100),
  CONSTRAINT campaign_audit_logs_details_check
    CHECK (jsonb_typeof(details) = 'object' AND octet_length(details::text) <= 40000)
);

CREATE INDEX campaign_audit_logs_campaign_created_idx
  ON campaign_audit_logs (campaign_id, created_at DESC, id DESC);

CREATE INDEX campaign_audit_logs_actor_created_idx
  ON campaign_audit_logs (actor_user_id, created_at DESC)
  WHERE actor_user_id IS NOT NULL;

CREATE INDEX campaign_audit_logs_target_created_idx
  ON campaign_audit_logs (target_user_id, created_at DESC)
  WHERE target_user_id IS NOT NULL;
