import { validCommunityCategory } from '../src/lib/community-categories.js';
// Institution fanpages are related to partner institutions, never to groups.
// This module uses the D1-shaped adapter so the Worker and the local SQLite
// server can share the same validation and authorization rules.
import { effectiveRole } from './user-schema.js';

export const PAGE_PERMISSIONS = Object.freeze(['profile', 'posts', 'comments']);
export const ALL_PAGE_PERMISSIONS = Object.freeze([...PAGE_PERMISSIONS]);
const REVIEWER_ROLES = new Set(['reviewer', 'admin', 'owner']);
const INSTITUTION_TYPES = new Set([
  'pesantren_madrasah', 'organisasi_kemasyarakatan', 'perguruan_tinggi',
  'observatorium_komunitas', 'lembaga_pemerintah', 'lainnya',
]);

export function normalizeInstitutionApplication(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = {
    institution: [body.institution, 160], type: [body.type, 40], region: [body.region, 160],
    representative: [body.representative, 120], position: [body.position, 120],
    contact: [body.contact, 160], website: [body.website || '', 240], purpose: [body.purpose || '', 1000],
  };
  const values = {};
  for (const [key, [value, max]] of Object.entries(fields)) {
    if (typeof value !== 'string' || value.trim().length > max) return null;
    values[key] = value.trim();
  }
  if (!values.institution || !INSTITUTION_TYPES.has(values.type) || !values.region ||
      !values.representative || !values.position || !values.contact || values.contact.length < 5) return null;
  if (values.website) {
    try {
      const url = new URL(values.website);
      if (!['http:', 'https:'].includes(url.protocol)) return null;
    } catch { return null; }
  }
  return values;
}

export class FanpageError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'FanpageError';
    this.status = status;
  }
}

export function isInstitutionOwner(profile) {
  return effectiveRole(profile) === 'owner';
}

export function canReviewPlatform(profile) {
  return REVIEWER_ROLES.has(effectiveRole(profile));
}

export function canReviewInstitutions(profile) {
  return canReviewPlatform(profile);
}

export function canManagePlatform(profile) {
  return effectiveRole(profile) === 'admin' || isInstitutionOwner(profile);
}

export function parsePagePermissions(value, { strict = false } = {}) {
  let parsed = value;
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value || '[]'); } catch {
      if (strict) throw new FanpageError(400, 'Permission halaman lembaga tidak valid.');
      return [];
    }
  }
  if (!Array.isArray(parsed)) {
    if (strict) throw new FanpageError(400, 'Permission halaman lembaga harus berupa daftar.');
    return [];
  }
  const permissions = [...new Set(parsed.filter((item) => PAGE_PERMISSIONS.includes(item)))];
  if (strict && (permissions.length !== parsed.length || permissions.length === 0)) {
    throw new FanpageError(400, 'Pilih setidaknya satu permission yang valid.');
  }
  return permissions;
}

function text(value, max, { min = 0, label = 'Data' } = {}) {
  if (typeof value !== 'string') throw new FanpageError(400, `${label} tidak valid.`);
  const result = value.trim();
  if (result.length < min || result.length > max) {
    throw new FanpageError(400, `${label} harus ${min ? `${min}–` : ''}${max} karakter.`);
  }
  return result;
}

function optionalUrl(value, label, { httpsOnly = false } = {}) {
  const result = value.trim();
  if (result.length > 1000) throw new FanpageError(400, `${label} terlalu panjang.`);
  if (!result) return '';
  try {
    const url = new URL(result);
    if (!['http:', 'https:'].includes(url.protocol) || (httpsOnly && url.protocol !== 'https:')) throw new Error();
    if (url.username || url.password) throw new Error();
    return url.href;
  } catch {
    throw new FanpageError(400, `${label} harus berupa URL yang valid${httpsOnly ? ' dengan HTTPS' : ''}.`);
  }
}

export function normalizePageSlug(value) {
  if (typeof value !== 'string') return '';
  const slug = value.trim().toLocaleLowerCase();
  return slug.length >= 3 && slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

export function institutionPageSlug(name, institutionId) {
  const base = String(name || 'lembaga').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'lembaga';
  const id = String(institutionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'page';
  return `${base.slice(0, 30)}-${id}`.slice(0, 80);
}

export function normalizeInstitutionPage(body, current = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new FanpageError(400, 'Data fanpage tidak valid.');
  const value = (key, fallback = '') => body[key] === undefined ? (current[key] ?? fallback) : body[key];
  const displayName = text(value('displayName', value('name', current.display_name || current.name)), 120, { min: 2, label: 'Nama fanpage' });
  const slug = normalizePageSlug(value('slug', current.slug));
  if (!slug) throw new FanpageError(400, 'Slug harus 3–80 karakter dengan huruf kecil, angka, atau tanda hubung.');
  const tagline = text(value('tagline', current.tagline), 180, { label: 'Tagline' });
  const description = text(value('description', current.description), 5000, { label: 'Deskripsi' });
  const website = optionalUrl(String(value('website', current.website || '')), 'Situs fanpage');
  const coverUrl = optionalUrl(String(value('coverUrl', current.cover_url || '')), 'Sampul fanpage', { httpsOnly: true });
  const avatarUrl = optionalUrl(String(value('avatarUrl', current.avatar_url || '')), 'Avatar fanpage', { httpsOnly: true });
  return { displayName, slug, tagline, description, website, coverUrl, avatarUrl };
}

export function normalizeInstitutionPost(body, current = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new FanpageError(400, 'Data postingan tidak valid.');
  const value = (key, fallback = '') => body[key] === undefined ? (current[key] ?? fallback) : body[key];
  const title = text(value('title'), 120, { min: 3, label: 'Judul' });
  const content = text(value('body'), 5000, { min: 3, label: 'Isi postingan' });
  const city = text(value('city', current.city), 100, { label: 'Lokasi' });
  const type = value('type', current.type || 'diskusi');
  if (!['diskusi', 'tanya', 'panduan'].includes(type)) throw new FanpageError(400, 'Postingan fanpage harus berupa diskusi, tanya, atau panduan.');
  const publicationKind = value('publicationKind', current.publicationKind || '');
  if (!['', 'pengumuman'].includes(publicationKind)) throw new FanpageError(400, 'Jenis publikasi lembaga tidak valid.');
  const category = value('category', current.category || '');
  if (publicationKind && !validCommunityCategory(category)) throw new FanpageError(400, 'Pengumuman resmi memerlukan kategori bidang ilmu.');
  if (category && !validCommunityCategory(category)) throw new FanpageError(400, 'Kategori bidang ilmu tidak valid.');
  return { title, body: content, city, type, publicationKind, category };
}

const PAGE_SELECT = `
  SELECT p.id AS institution_id,p.name AS institution_name,p.institution_type,p.region,
    p.official_contact,p.website AS institution_website,p.status AS institution_status,
    f.slug,f.display_name,f.tagline,f.description,f.website,f.cover_url,f.avatar_url,
    f.created,f.updated
  FROM institution_pages f
  JOIN partner_institutions p ON p.id=f.institution_id`;

export function institutionPageView(row) {
  if (!row) return null;
  return {
    id: row.institution_id,
    institutionId: row.institution_id,
    slug: row.slug,
    name: row.display_name || row.institution_name,
    institutionName: row.institution_name,
    type: row.institution_type,
    region: row.region,
    contact: row.official_contact,
    website: row.website || row.institution_website || '',
    tagline: row.tagline || '',
    description: row.description || '',
    coverUrl: row.cover_url || '',
    avatarUrl: row.avatar_url || '',
    status: row.institution_status,
    created: row.created,
    updated: row.updated,
    ...(row.postCount !== undefined ? { postCount: Number(row.postCount || 0) } : {}),
  };
}

function optionsProfileTable(options) {
  const table = options?.profileTable || 'users';
  if (!['users', 'accounts'].includes(table)) throw new Error('Unsupported profile table');
  return table;
}

export async function findInstitutionPage(database, slug, { publicOnly = true, profileTable = 'users' } = {}) {
  const table = optionsProfileTable({ profileTable });
  const row = await database.prepare(`${PAGE_SELECT}
    WHERE f.slug=? ${publicOnly ? "AND p.status='active'" : ''} LIMIT 1`)
    .bind(slug).first();
  // The profile table is deliberately validated above even though this query
  // only reads public institution fields. It keeps adapter option handling
  // consistent for callers that also fetch managers.
  void table;
  return row || null;
}

export async function listInstitutionPages(database, { publicOnly = true } = {}) {
  const rows = await database.prepare(`${PAGE_SELECT}
    ${publicOnly ? "WHERE p.status='active'" : ''}
    ORDER BY f.display_name COLLATE NOCASE ASC`).all();
  return (rows.results || []).map(institutionPageView);
}

// Only pages the authenticated account can actually publish for. An approved
// applicant is normally enrolled as a page manager, but approval alone must
// never become an implicit publishing permission.
export async function listPublishableInstitutionPages(database, profile) {
  if (!profile) throw new FanpageError(401, 'Silakan masuk untuk memilih identitas penerbit.');
  const pages = await listInstitutionPages(database);
  if (isInstitutionOwner(profile)) return pages;
  const rows = await database.prepare('SELECT institution_id,permissions FROM institution_page_managers WHERE user_id=?').bind(profile.id).all();
  const allowed = new Set((rows.results || []).filter(row => parsePagePermissions(row.permissions).includes('posts')).map(row => row.institution_id));
  return pages.filter(page => allowed.has(page.institutionId));
}

export async function pageAccess(database, profile, institutionId) {
  if (!profile) return null;
  if (isInstitutionOwner(profile)) return { owner: true, permissions: [...ALL_PAGE_PERMISSIONS] };
  const manager = await database.prepare(`
    SELECT permissions FROM institution_page_managers
    WHERE institution_id=? AND user_id=?`).bind(institutionId, profile.id).first();
  if (!manager) return null;
  return { owner: false, permissions: parsePagePermissions(manager.permissions) };
}

export async function requirePageAccess(database, profile, institutionId) {
  if (!profile) throw new FanpageError(401, 'Silakan masuk untuk mengelola fanpage.');
  const access = await pageAccess(database, profile, institutionId);
  if (!access) throw new FanpageError(403, 'Anda bukan owner atau page admin lembaga ini.');
  return access;
}

export function requirePagePermission(access, permission) {
  if (!access?.owner && !access?.permissions?.includes(permission)) {
    throw new FanpageError(403, 'Permission ini hanya dapat digunakan oleh owner atau page admin yang ditugaskan.');
  }
}

export async function listInstitutionPagePosts(database, institutionId, { limit = 50, before = '' } = {}) {
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  let cursor = null;
  if (before) {
    cursor = await database.prepare('SELECT id,created FROM posts WHERE id=?').bind(before).first();
    if (!cursor) throw new FanpageError(400, 'Cursor postingan tidak valid.');
  }
  const condition = cursor ? ' AND (p.created < ? OR (p.created = ? AND p.id < ?))' : '';
  const bindings = cursor ? [institutionId, cursor.created, cursor.created, cursor.id, parsedLimit + 1] : [institutionId, parsedLimit + 1];
  const rows = await database.prepare(`
    SELECT p.* FROM posts p
    JOIN institution_page_posts fp ON fp.post_id=p.id
    WHERE fp.institution_id=? AND (p.group_id IS NULL OR p.group_id='')
    ${condition}
    ORDER BY p.created DESC,p.id DESC LIMIT ?`).bind(...bindings).all();
  const values = rows.results || [];
  const hasMore = values.length > parsedLimit;
  const selected = hasMore ? values.slice(0, parsedLimit) : values;
  return { rows: selected, nextCursor: hasMore ? selected.at(-1)?.id || null : null };
}

export async function findInstitutionPagePost(database, institutionId, postId) {
  return await database.prepare(`
    SELECT p.* FROM posts p JOIN institution_page_posts fp ON fp.post_id=p.id
    WHERE fp.institution_id=? AND p.id=?`).bind(institutionId, postId).first();
}

export async function listInstitutionComments(database, institutionId, { profileTable = 'users', limit = 100 } = {}) {
  const table = optionsProfileTable({ profileTable });
  const parsedLimit = Math.min(200, Math.max(1, Number(limit) || 100));
  const rows = await database.prepare(`
    SELECT c.id,c.body AS text,c.created AS date,c.post_id,p.title AS post_title,
      u.name AS author,u.username AS author_username
    FROM comments c
    JOIN posts p ON p.id=c.post_id
    JOIN institution_page_posts fp ON fp.post_id=p.id
    JOIN ${table} u ON u.id=c.user_id
    WHERE fp.institution_id=? ORDER BY c.created DESC,c.id DESC LIMIT ?`)
    .bind(institutionId, parsedLimit).all();
  return (rows.results || []).map((row) => ({
    id: row.id, text: row.text, date: row.date, postId: row.post_id, postTitle: row.post_title,
    author: row.author, authorUsername: row.author_username || '',
  }));
}

export async function deleteInstitutionComment(database, profile, slug, commentId) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  const access = await requirePageAccess(database, profile, page.institution_id);
  requirePagePermission(access, 'comments');
  const comment = await database.prepare(`
    SELECT c.id FROM comments c JOIN institution_page_posts fp ON fp.post_id=c.post_id
    WHERE fp.institution_id=? AND c.id=?`).bind(page.institution_id, commentId).first();
  if (!comment) throw new FanpageError(404, 'Komentar fanpage tidak ditemukan.');
  await database.prepare('DELETE FROM comments WHERE id=?').bind(commentId).run();
  return { ok: true };
}

export async function updateInstitutionPage(database, profile, slug, body) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  const access = await requirePageAccess(database, profile, page.institution_id);
  requirePagePermission(access, 'profile');
  const value = normalizeInstitutionPage(body, page);
  const now = new Date().toISOString();
  try {
    await database.prepare(`UPDATE institution_pages SET slug=?,display_name=?,tagline=?,description=?,website=?,cover_url=?,avatar_url=?,updated=? WHERE institution_id=?`)
      .bind(value.slug, value.displayName, value.tagline, value.description, value.website, value.coverUrl, value.avatarUrl, now, page.institution_id).run();
  } catch (error) {
    if (/UNIQUE constraint failed/i.test(String(error?.message || error))) throw new FanpageError(409, 'Slug fanpage sudah digunakan.');
    throw error;
  }
  return await findInstitutionPage(database, value.slug, { publicOnly: false });
}

async function runBatch(database, statements) {
  if (typeof database.batch === 'function') return await database.batch(statements);
  for (const statement of statements) await statement.run();
  return [];
}

export async function createInstitutionPost(database, profile, slug, body, { publicGroup = null } = {}) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  const access = await requirePageAccess(database, profile, page.institution_id);
  requirePagePermission(access, 'posts');
  const value = normalizeInstitutionPost(body);
  const id = crypto.randomUUID();
  const created = new Date().toISOString();
  await runBatch(database, [
    database.prepare(`INSERT INTO posts (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES (?,?,?,?,?,?,?,?,?,'',?)`)
      .bind(id, profile.id, profile.name, value.type, value.title, value.body, value.city, JSON.stringify({ ...(value.publicationKind ? { publicationKind: value.publicationKind } : {}), ...(value.category ? { category: value.category } : {}) }), publicGroup, created),
    database.prepare('INSERT INTO institution_page_posts (post_id,institution_id,created_by,created) VALUES (?,?,?,?)')
      .bind(id, page.institution_id, profile.id, created),
  ]);
  return await findInstitutionPagePost(database, page.institution_id, id);
}

export async function updateInstitutionPost(database, profile, slug, postId, body) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  const access = await requirePageAccess(database, profile, page.institution_id);
  requirePagePermission(access, 'posts');
  const post = await findInstitutionPagePost(database, page.institution_id, postId);
  if (!post) throw new FanpageError(404, 'Postingan fanpage tidak ditemukan.');
  let previous = {};
  try { previous = JSON.parse(post.details || '{}'); } catch { /* legacy post */ }
  const value = normalizeInstitutionPost(body, { ...post, publicationKind: previous.publicationKind, category: previous.category });
  await database.prepare('UPDATE posts SET type=?,title=?,body=?,city=?,details=? WHERE id=?')
    .bind(value.type, value.title, value.body, value.city, JSON.stringify({ ...(value.publicationKind ? { publicationKind: value.publicationKind } : {}), ...(value.category ? { category: value.category } : {}) }), postId).run();
  return await findInstitutionPagePost(database, page.institution_id, postId);
}

export async function deleteInstitutionPost(database, profile, slug, postId) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  const access = await requirePageAccess(database, profile, page.institution_id);
  requirePagePermission(access, 'posts');
  const post = await findInstitutionPagePost(database, page.institution_id, postId);
  if (!post) throw new FanpageError(404, 'Postingan fanpage tidak ditemukan.');
  await database.prepare('DELETE FROM posts WHERE id=?').bind(postId).run();
  return { ok: true };
}

export async function listInstitutionManagers(database, profile, slug, { profileTable = 'users' } = {}) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  if (!isInstitutionOwner(profile)) throw new FanpageError(profile ? 403 : 401, 'Hanya owner yang dapat mengelola page admin.');
  const table = optionsProfileTable({ profileTable });
  const rows = await database.prepare(`
    SELECT u.id,u.name,u.email,u.username,m.permissions,m.created
    FROM institution_page_managers m JOIN ${table} u ON u.id=m.user_id
    WHERE m.institution_id=? ORDER BY u.name COLLATE NOCASE`).bind(page.institution_id).all();
  return (rows.results || []).map((row) => ({
    id: row.id, name: row.name, email: row.email, username: row.username || '',
    permissions: parsePagePermissions(row.permissions), created: row.created,
  }));
}

export async function setInstitutionManager(database, profile, slug, userId, body, { profileTable = 'users' } = {}) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  if (!isInstitutionOwner(profile)) throw new FanpageError(profile ? 403 : 401, 'Hanya owner yang dapat mengelola page admin.');
  const userTable = optionsProfileTable({ profileTable });
  const user = await database.prepare(`SELECT id FROM ${userTable} WHERE id=?`).bind(userId).first();
  if (!user) throw new FanpageError(404, 'Akun page admin tidak ditemukan.');
  const permissions = parsePagePermissions(body?.permissions, { strict: true });
  const now = new Date().toISOString();
  await database.prepare(`INSERT INTO institution_page_managers
    (institution_id,user_id,permissions,created,updated) VALUES (?,?,?,?,?)
    ON CONFLICT(institution_id,user_id) DO UPDATE SET permissions=excluded.permissions,updated=excluded.updated`)
    .bind(page.institution_id, userId, JSON.stringify(permissions), now, now).run();
  return { id: userId, permissions };
}

export async function removeInstitutionManager(database, profile, slug, userId) {
  const page = await findInstitutionPage(database, slug, { publicOnly: false });
  if (!page) throw new FanpageError(404, 'Fanpage lembaga tidak ditemukan.');
  if (!isInstitutionOwner(profile)) throw new FanpageError(profile ? 403 : 401, 'Hanya owner yang dapat mengelola page admin.');
  await database.prepare('DELETE FROM institution_page_managers WHERE institution_id=? AND user_id=?')
    .bind(page.institution_id, userId).run();
  return { ok: true };
}

export async function listInstitutionOwnerAccounts(database, profile, { profileTable = 'users' } = {}) {
  if (!isInstitutionOwner(profile)) throw new FanpageError(profile ? 403 : 401, 'Halaman owner hanya untuk superuser.');
  const table = optionsProfileTable({ profileTable });
  const rows = await database.prepare(`SELECT id,name,email,username FROM ${table} ORDER BY name COLLATE NOCASE`).all();
  return (rows.results || []).map((row) => ({ id: row.id, name: row.name, email: row.email, username: row.username || '' }));
}

export async function institutionOwnerDashboard(database, profile, { profileTable = 'users' } = {}) {
  if (!isInstitutionOwner(profile)) throw new FanpageError(profile ? 403 : 401, 'Halaman owner hanya untuk superuser.');
  const table = optionsProfileTable({ profileTable });
  const [pages, applications] = await Promise.all([
    database.prepare(`SELECT p.id AS institution_id,p.name AS institution_name,p.status AS institution_status,
      f.slug,f.display_name,f.updated,COUNT(m.user_id) AS managerCount
      FROM partner_institutions p LEFT JOIN institution_pages f ON f.institution_id=p.id
      LEFT JOIN institution_page_managers m ON m.institution_id=p.id
      GROUP BY p.id,p.name,p.status,f.slug,f.display_name,f.updated ORDER BY p.name COLLATE NOCASE`).all(),
    database.prepare(`SELECT a.*,u.name AS applicant_name,u.email AS applicant_email
      FROM institution_applications a JOIN ${table} u ON u.id=a.applicant_user_id
      WHERE a.status IN ('pending','revision') ORDER BY a.updated ASC LIMIT 100`).all(),
  ]);
  return {
    pages: (pages.results || []).map((row) => ({
      id: row.institution_id, name: row.display_name || row.institution_name,
      institutionName: row.institution_name, slug: row.slug || '', status: row.institution_status,
      managerCount: Number(row.managerCount || 0), updated: row.updated,
    })),
    applications: applications.results || [],
  };
}

// Used in the same transaction as application approval. The institution id is
// part of the slug so two institutions with the same name cannot collide.
export function institutionPageForApplicationStatement(database, application, now) {
  const slug = institutionPageSlug(application.institution_name, application.id);
  return database.prepare(`INSERT OR IGNORE INTO institution_pages
    (institution_id,slug,display_name,tagline,description,website,cover_url,avatar_url,created,updated)
    VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .bind(application.id, slug, application.institution_name, '', '', application.website || '', '', '', now, now);
}
