-- Add owner capability without changing the legacy users.role CHECK constraint.
-- A separate flag works on both the original schema and installations where an
-- earlier 0012 attempt already widened or partially changed that column.
-- Existing role values remain intact; the Worker resolves role='owner' from
-- this flag while still accepting legacy rows whose stored role is 'owner'.

CREATE TABLE IF NOT EXISTS user_owner_flags (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_owner INTEGER NOT NULL DEFAULT 0 CHECK (is_owner IN (0,1))
);
