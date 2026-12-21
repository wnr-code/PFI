-- Preparation for direct Google login. This migration does not enable login,
-- change existing user IDs, or link accounts by email.
-- Only an explicit, authenticated and verified linking flow may insert a row.
CREATE TABLE IF NOT EXISTS google_identity_links (
  google_sub TEXT PRIMARY KEY CHECK(length(google_sub) BETWEEN 1 AND 255),
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  linked_at TEXT NOT NULL DEFAULT (datetime('now'))
);
