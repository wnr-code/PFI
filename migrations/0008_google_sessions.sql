-- Direct Google session storage. Routes in google-auth.js create and accept
-- these sessions only after verified OIDC and CSRF protections.
CREATE TABLE IF NOT EXISTS google_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS google_sessions_expiry ON google_sessions(expires_at);
CREATE INDEX IF NOT EXISTS google_sessions_user ON google_sessions(user_id);
