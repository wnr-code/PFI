-- Keep existing OAuth transaction rows, including any pre-existing link draft.
-- The HTTP flow only saves and consumes purpose='login' rows; old drafts remain
-- inert and are never used as proof of account ownership. This index supports
-- the per-browser pending-login limit without dropping or rewriting data.
CREATE INDEX IF NOT EXISTS google_oauth_transactions_browser_expiry
  ON google_oauth_transactions(browser_hash, expires_at);
