// Shared, additive user-schema helpers. Existing D1 IDs and relations are never
// replaced; only missing, statically defined profile columns are added.
export const requiredUserColumns = {
  name: "TEXT NOT NULL DEFAULT ''",
  org: "TEXT NOT NULL DEFAULT ''",
  bio: "TEXT NOT NULL DEFAULT ''",
  avatar_url: "TEXT NOT NULL DEFAULT ''",
  cover_theme: "TEXT NOT NULL DEFAULT 'orbit'",
  role: "TEXT NOT NULL DEFAULT 'observer'",
  verification: "TEXT NOT NULL DEFAULT 'none'",
  evidence: "TEXT NOT NULL DEFAULT ''",
  review_note: "TEXT NOT NULL DEFAULT ''",
  prefs: "TEXT NOT NULL DEFAULT '{}'",
  created: "TEXT NOT NULL DEFAULT ''",
  updated: "TEXT NOT NULL DEFAULT ''",
  username: "TEXT NOT NULL DEFAULT ''",
  username_updated_at: "TEXT NOT NULL DEFAULT ''",
  whatsapp: "TEXT NOT NULL DEFAULT ''",
  onboarding_required: "INTEGER NOT NULL DEFAULT 0",
};

function usernameSlug(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
}

export function usernameBase(name) {
  const slug = usernameSlug(name);
  return slug.length >= 3 ? slug : 'pengamat';
}

export function usernameCandidate(base, suffix = 1) {
  const suffixPart = suffix === 1 ? '' : `-${suffix}`;
  const stem = String(base || 'pengamat').slice(0, 30 - suffixPart.length).replace(/-+$/g, '');
  return `${stem || 'pengamat'}${suffixPart}`;
}

// User-supplied usernames must be explicit valid slugs, not silently replaced
// with the automatic fallback used for provisioning.
export function normalizeUsername(value) {
  if (typeof value !== 'string') return null;
  const slug = value.trim();
  return slug.length >= 3 && slug.length <= 30 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

// Keep the user's readable format while enforcing a reasonable international
// phone-number shape. Empty is allowed for ordinary profile edits; onboarding
// separately requires a non-empty value.
export function normalizeWhatsApp(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > 30 || !/^\+?[0-9\s().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 ? trimmed : null;
}

export async function ensureUsername(database, userId, name) {
  const current = await database.prepare('SELECT username FROM users WHERE id = ?').bind(userId).first();
  if (current?.username) return current.username;
  const base = usernameBase(name);
  for (let suffix = 1; suffix <= 9999; suffix += 1) {
    const candidate = usernameCandidate(base, suffix);
    try {
      await database.prepare("UPDATE users SET username = ?, updated = datetime('now') WHERE id = ? AND username = ''")
        .bind(candidate, userId).run();
      // A concurrent provisioner may have filled the username while this
      // UPDATE was waiting. Read it back instead of treating changes:0 as failure.
      const saved = await database.prepare('SELECT username FROM users WHERE id = ?').bind(userId).first();
      if (saved?.username) return saved.username;
    } catch (error) {
      if (!/UNIQUE constraint failed/i.test(String(error?.message || error))) throw error;
    }
  }
  throw new Error('Username unik tidak dapat dibuat.');
}

// Early Production used an older users table. CREATE TABLE IF NOT EXISTS does
// not add newer columns, so upgrade only the missing, statically defined fields
// while preserving every existing account and related row.
export async function ensureUserSchema(database) {
  if (!database?.prepare) throw new Error('D1 binding is unavailable');
  const result = await database.prepare('PRAGMA table_info(users)').all();
  const existing = new Set((result.results || []).map((column) => column.name));
  if (!existing.has('id') || !existing.has('email')) {
    throw new Error('D1 schema mismatch: users.id and users.email are required');
  }
  for (const [column, definition] of Object.entries(requiredUserColumns)) {
    if (!existing.has(column)) {
      await database.prepare(`ALTER TABLE users ADD COLUMN ${column} ${definition}`).run();
    }
  }
  // Most requests only read an already-migrated schema. Even IF NOT EXISTS DDL
  // is a database write operation on D1 and can block every authenticated API
  // request when writes are unavailable. Check metadata before repairing.
  const objects = await database.prepare("SELECT name FROM sqlite_master WHERE (type='index' AND name='users_username_unique') OR (type='table' AND name='user_owner_flags')").all();
  const present = new Set((objects.results || []).map(row => row.name));
  if (!present.has('users_username_unique')) await database.prepare("CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username) WHERE username <> ''").run();
  // Owner capability is additive. Keeping it outside users avoids rebuilding
  // the table or weakening a legacy role CHECK constraint during migration.
  if (!present.has('user_owner_flags')) await database.prepare(`CREATE TABLE IF NOT EXISTS user_owner_flags (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    is_owner INTEGER NOT NULL DEFAULT 0 CHECK (is_owner IN (0,1))
  )`).run();
}

export const USER_PROFILE_COLUMNS = 'id,email,name,username,org,bio,avatar_url,cover_theme,role,verification,review_note,created,prefs,whatsapp,onboarding_required';

// Resolve the effective role at the profile boundary. Existing databases may
// still contain role='owner'; new owner grants use the additive flag instead.
export function effectiveRole(profile) {
  return profile?.is_owner === 1 || profile?.is_owner === true || profile?.role === 'owner'
    ? 'owner'
    : profile?.role || 'observer';
}

export async function findUserProfile(database, userId) {
  return await database.prepare(`
    SELECT u.id,u.email,u.name,u.username,u.org,u.bio,u.avatar_url,u.cover_theme,
      u.role AS stored_role,
      CASE WHEN COALESCE(f.is_owner,0)=1 THEN 'owner' ELSE u.role END AS role,
      u.verification,u.review_note,u.created,u.prefs,u.whatsapp,u.onboarding_required,
      COALESCE(f.is_owner,0) AS is_owner
    FROM users u
    LEFT JOIN user_owner_flags f ON f.user_id=u.id
    WHERE u.id = ?
  `).bind(userId).first();
}
