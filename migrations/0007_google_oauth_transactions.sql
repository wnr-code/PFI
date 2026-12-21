-- Short-lived server-side OAuth transactions used by google-auth.js.
-- Applying this migration alone does not enable Google login.
CREATE TABLE IF NOT EXISTS google_oauth_transactions (
  state_hash TEXT PRIMARY KEY,
  browser_hash TEXT NOT NULL,
  nonce TEXT NOT NULL,
  verifier TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'link')),
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  CHECK ((purpose = 'login' AND user_id IS NULL) OR (purpose = 'link' AND user_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS google_oauth_transactions_expiry ON google_oauth_transactions(expires_at);
