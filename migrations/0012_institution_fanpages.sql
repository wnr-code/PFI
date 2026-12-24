-- Institution fanpages are additive and never alter the legacy users table.
-- In particular, do not rename or rebuild users.role: Production may have a
-- different role CHECK constraint, and owner capability is stored separately
-- in user_owner_flags by migration 0013.
--
-- IF NOT EXISTS also makes this file safe to rehearse when an earlier attempt
-- created only some of the fanpage objects. Existing rows and page edits are
-- never overwritten.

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
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permissions TEXT NOT NULL DEFAULT '["posts"]',
  created TEXT NOT NULL,
  updated TEXT NOT NULL,
  PRIMARY KEY (institution_id, user_id)
);
CREATE INDEX IF NOT EXISTS institution_page_managers_user ON institution_page_managers(user_id, institution_id);

CREATE TABLE IF NOT EXISTS institution_page_posts (
  post_id TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  institution_id TEXT NOT NULL REFERENCES partner_institutions(id) ON DELETE CASCADE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS institution_page_posts_institution
  ON institution_page_posts(institution_id, created DESC);

-- Existing approved partners receive a stable public page without changing
-- their application or partner records. Owners can edit the slug later.
INSERT OR IGNORE INTO institution_pages
  (institution_id,slug,display_name,tagline,description,website,cover_url,avatar_url,created,updated)
SELECT p.id,'lembaga-'||p.id,p.name,'','',p.website,'','',p.created,p.updated
FROM partner_institutions p;
