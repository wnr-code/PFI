-- Minimal audit of owner actions on other users' posts; no content snapshot or
-- foreign keys so a deleted post/account does not erase accountability.
CREATE TABLE IF NOT EXISTS post_management_audit (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  author_id TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  reason TEXT NOT NULL,
  outcome TEXT NOT NULL,
  created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS post_management_audit_post ON post_management_audit(post_id, created DESC);
