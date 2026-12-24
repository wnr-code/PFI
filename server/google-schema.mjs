// Additive Google auth and profile storage for the legacy SQLite database.
// Existing accounts, OAuth transactions, links, and sessions are never rebuilt
// or deleted here. Missing columns are added with safe defaults only.
const legacyAccountColumns = {
  name: "TEXT NOT NULL DEFAULT ''",
  password: "TEXT NOT NULL DEFAULT ''",
  org: "TEXT NOT NULL DEFAULT ''",
  bio: "TEXT NOT NULL DEFAULT ''",
  avatar_url: "TEXT NOT NULL DEFAULT ''",
  cover_theme: "TEXT NOT NULL DEFAULT 'orbit'",
  role: "TEXT NOT NULL DEFAULT 'observer'",
  is_owner: 'INTEGER NOT NULL DEFAULT 0',
  verification: "TEXT NOT NULL DEFAULT 'none'",
  evidence: "TEXT NOT NULL DEFAULT ''",
  review_note: "TEXT NOT NULL DEFAULT ''",
  prefs: "TEXT NOT NULL DEFAULT '{}'",
  created: "TEXT NOT NULL DEFAULT ''",
  updated: "TEXT NOT NULL DEFAULT ''",
  username: "TEXT NOT NULL DEFAULT ''",
  username_updated_at: "TEXT NOT NULL DEFAULT ''",
  whatsapp: "TEXT NOT NULL DEFAULT ''",
  onboarding_required: 'INTEGER NOT NULL DEFAULT 0',
};

function ensureLegacyProfileSchema(database) {
  const columns = database.prepare('PRAGMA table_info(accounts)').all();
  const existing = new Set(columns.map((column) => column.name));
  if (!existing.has('id') || !existing.has('email')) {
    throw new Error('Legacy schema mismatch: accounts.id and accounts.email are required');
  }
  for (const [column, definition] of Object.entries(legacyAccountColumns)) {
    if (!existing.has(column)) database.exec(`ALTER TABLE accounts ADD COLUMN ${column} ${definition}`);
  }
  database.exec("CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_unique ON accounts(username) WHERE username <> ''");
}

export function ensureLegacyGoogleSchema(database) {
  if (!database?.exec) throw new TypeError('SQLite database is required');
  database.exec(`
    CREATE TABLE IF NOT EXISTS profile_avatars (
      user_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
      mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp')),
      sha256 TEXT NOT NULL,
      original BLOB NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS google_identity_links (
      google_sub TEXT PRIMARY KEY CHECK(length(google_sub) BETWEEN 1 AND 255),
      user_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
      linked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS google_oauth_transactions (
      state_hash TEXT PRIMARY KEY,
      browser_hash TEXT NOT NULL,
      nonce TEXT NOT NULL,
      verifier TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK (purpose IN ('login', 'link')),
      user_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      CHECK ((purpose = 'login' AND user_id IS NULL) OR (purpose = 'link' AND user_id IS NOT NULL))
    );
    CREATE INDEX IF NOT EXISTS google_oauth_transactions_expiry
      ON google_oauth_transactions(expires_at);
    CREATE INDEX IF NOT EXISTS google_oauth_transactions_browser_expiry
      ON google_oauth_transactions(browser_hash, expires_at);
    CREATE TABLE IF NOT EXISTS google_sessions (
      token_hash TEXT PRIMARY KEY,
      csrf_hash TEXT,
      user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL CHECK(expires_at > created_at)
    );
    CREATE INDEX IF NOT EXISTS google_sessions_expiry
      ON google_sessions(expires_at);
    CREATE INDEX IF NOT EXISTS google_sessions_user
      ON google_sessions(user_id);
  `);
  // If an early local development database already has google_sessions, add
  // only the missing CSRF column; never rebuild or delete existing sessions.
  const columns = database.prepare('PRAGMA table_info(google_sessions)').all();
  if (columns.length && !columns.some((column) => column.name === 'csrf_hash')) {
    database.exec('ALTER TABLE google_sessions ADD COLUMN csrf_hash TEXT');
  }
  ensureLegacyProfileSchema(database);
}
