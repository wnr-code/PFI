// Additive fanpage storage for the legacy SQLite server. The Worker uses the
// equivalent D1 migration; this module keeps local development on the same API.
export function ensureLegacyFanpageSchema(database) {
  if (!database?.exec) throw new TypeError('SQLite database is required');
  database.exec(`
    CREATE TABLE IF NOT EXISTS institution_applications (
      id TEXT PRIMARY KEY,
      applicant_user_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
      institution_name TEXT NOT NULL,
      institution_type TEXT NOT NULL CHECK (institution_type IN (
        'pesantren_madrasah','organisasi_kemasyarakatan','perguruan_tinggi',
        'observatorium_komunitas','lembaga_pemerintah','lainnya'
      )),
      region TEXT NOT NULL,
      representative_name TEXT NOT NULL,
      representative_position TEXT NOT NULL,
      official_contact TEXT NOT NULL,
      website TEXT NOT NULL DEFAULT '',
      purpose TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','revision','approved','rejected')),
      review_note TEXT NOT NULL DEFAULT '',
      reviewed_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      created TEXT NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS institution_applications_status_updated
      ON institution_applications(status, updated);

    CREATE TABLE IF NOT EXISTS partner_institutions (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL UNIQUE REFERENCES institution_applications(id),
      name TEXT NOT NULL,
      institution_type TEXT NOT NULL,
      region TEXT NOT NULL,
      official_contact TEXT NOT NULL,
      website TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
      coordinator_user_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      created TEXT NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS partner_institutions_name_unique
      ON partner_institutions(lower(name));

    CREATE TABLE IF NOT EXISTS institution_application_reviews (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES institution_applications(id) ON DELETE CASCADE,
      reviewer_user_id TEXT NOT NULL REFERENCES accounts(id),
      decision TEXT NOT NULL CHECK (decision IN ('approved','revision','rejected')),
      note TEXT NOT NULL,
      created TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS institution_application_reviews_history
      ON institution_application_reviews(application_id, created DESC);

    CREATE TABLE IF NOT EXISTS institution_pages (
      institution_id TEXT PRIMARY KEY REFERENCES partner_institutions(id) ON DELETE CASCADE,
      slug TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      created TEXT NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS institution_pages_updated ON institution_pages(updated DESC);

    CREATE TABLE IF NOT EXISTS institution_page_managers (
      institution_id TEXT NOT NULL REFERENCES partner_institutions(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      permissions TEXT NOT NULL DEFAULT '["posts"]',
      created TEXT NOT NULL,
      updated TEXT NOT NULL,
      PRIMARY KEY (institution_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS institution_page_managers_user
      ON institution_page_managers(user_id, institution_id);

    CREATE TABLE IF NOT EXISTS institution_page_posts (
      post_id TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
      institution_id TEXT NOT NULL REFERENCES partner_institutions(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      created TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS institution_page_posts_institution
      ON institution_page_posts(institution_id, created DESC);
  `);
  // Keep already-approved local partners visible after upgrading an old local
  // database. Existing page edits are never overwritten.
  database.exec(`INSERT OR IGNORE INTO institution_pages
    (institution_id,slug,display_name,tagline,description,website,cover_url,avatar_url,created,updated)
    SELECT p.id,'lembaga-'||p.id,p.name,'','',p.website,'','',p.created,p.updated
    FROM partner_institutions p`);
}
