import { normalizeCommunityEvent } from '../src/lib/community-event.js';
import { authorizePostChange, normalizePostEdit, OWNER_AUDIT_REASON, PostManagementError } from './post-management.js';
import { normalizeGeneralObservation } from '../src/lib/community-observation.js';
import { validCommunityCategory } from '../src/lib/community-categories.js';
// PFI — Platform Falak Indonesia | Maintainer: @wnr-code
// Repository: https://github.com/wnr-code/PFI
// Project support: https://trakteer.id/lanteraku/tip
// AI-assisted implementation; reviewed and maintained by the project maintainer.
import { SITES, calculateHisab, hijri, localTime } from '../src/lib/astro.js';
import {
  ensureUserSchema, ensureUsername, findUserProfile, effectiveRole, normalizeUsername, normalizeWhatsApp,
} from './user-schema.js';
import {
  GOOGLE_CALLBACK_PATH, beginGoogleLogin, googleCallback, googleLogout, googleSession,
  guardGoogleCsrf, findGoogleSessionUser, googleConfig, clearGoogleAuthCookies,
} from './google-auth.js';
import {
  DeletionError, DELETE_CONFIRMATIONS, deleteAccount, deleteContent, ownerOverview,
  requireDeletionConfirmation,
} from './deletion.js';
import {
  FanpageError, canReviewPlatform, canManagePlatform, isInstitutionOwner, ALL_PAGE_PERMISSIONS,
  requirePageAccess, requirePagePermission, findInstitutionPage, listInstitutionPages, listPublishableInstitutionPages, institutionPageView, listInstitutionPagePosts,
  listInstitutionComments, deleteInstitutionComment,
  updateInstitutionPage, createInstitutionPost, updateInstitutionPost, deleteInstitutionPost,
  listInstitutionManagers, setInstitutionManager, removeInstitutionManager,
  institutionOwnerDashboard, institutionPageForApplicationStatement, listInstitutionOwnerAccounts,
} from './institution-fanpage.js';

export { ensureUserSchema, usernameBase, usernameCandidate } from './user-schema.js';

/**
 * PFI Cloudflare Worker API (migration phase 1).
 *
 * This Worker intentionally exposes only endpoints that have been ported and
 * tested at this stage. Do not point production traffic at it until the
 * remaining legacy routes have been migrated and integration-tested.
 *
 * Required Google vars/secrets for authentication:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI
 * Bindings:
 *   falaq (D1), r2falaq (R2)
 */

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
};

function json(data, status = 200, headers = {}) {
  const responseHeaders = new Headers(JSON_HEADERS);
  if (headers instanceof Headers) {
    if (typeof headers.getSetCookie === 'function') {
      for (const cookie of headers.getSetCookie()) responseHeaders.append('Set-Cookie', cookie);
      headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') responseHeaders.set(key, value);
      });
    } else headers.forEach((value, key) => responseHeaders.append(key, value));
  } else {
    for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value);
  }
  return new Response(JSON.stringify(data), { status, headers: responseHeaders });
}

function fail(status, message, diagnostic = null) {
  return json({ error: message, ...(diagnostic || {}) }, status);
}

async function deletionResponse(handler) {
  try {
    const result = await handler();
    return json(result, result?.databaseDeleted && result?.ok === false ? 202 : 200);
  } catch (error) {
    if (error instanceof DeletionError) {
      return fail(error.status, error.message, { code: error.code, ...error.details });
    }
    throw error;
  }
}

function deletionRequestAllowed(request) {
  return request.headers.get('x-pfi-request') === 'workspace';
}

function publicDiagnostic(error) {
  const message = String(error?.message || error || 'Unknown error');
  if (/UNIQUE constraint failed/i.test(message)) return { code: 'DATABASE_UNIQUE_CONFLICT', detail: 'Data akun bertabrakan dengan akun yang sudah tersimpan.' };
  if (/no such table|no such column|has no column named/i.test(message)) return { code: 'DATABASE_SCHEMA_MISMATCH', detail: 'Struktur basis data Production belum sesuai dengan aplikasi.' };
  if (/daily limit|quota|write limit|rows written limit|read.only|readonly|database is locked|SQLITE_BUSY/i.test(message)) return { code: 'DATABASE_WRITE_UNAVAILABLE', detail: 'Penyimpanan sementara tidak menerima perubahan. Coba lagi nanti; jika berlanjut, hubungi pengelola PFI.' };
  if (/D1|SQLITE|database/i.test(message)) return { code: 'DATABASE_OPERATION_FAILED', detail: 'Penyimpanan profil akun gagal diproses.' };
  if (/fetch|network|upstream/i.test(message)) return { code: 'IDENTITY_UPSTREAM_FAILED', detail: 'Layanan verifikasi identitas tidak dapat dihubungi.' };
  return { code: 'INTERNAL_ERROR', detail: 'Terjadi kesalahan internal yang belum dikenali.' };
}

// Pending rukyat reports are private to their owner and authorized reviewers.
export const HISAB_METHODS = Object.freeze(['comparison', 'mabims']);
export function normalizeHisabSite(siteId, location) {
  const known = SITES.find((item) => item.id === siteId);
  if (known) return known;
  if (siteId !== 'custom' || !location || typeof location !== 'object') return null;
  const city = typeof location.city === 'string' ? location.city.trim() : '';
  const region = typeof location.region === 'string' ? location.region.trim() : '';
  const lat = Number(location.lat), lon = Number(location.lon), elev = Number(location.elev), offset = Number(location.offset);
  if (!city || city.length > 80 || region.length > 80 || [location.lat, location.lon, location.elev, location.offset].some(value => value == null || (typeof value === 'string' && !value.trim()) || !['number', 'string'].includes(typeof value)) || !Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180 || !Number.isFinite(elev) || elev < -500 || elev > 9000 || !Number.isInteger(offset) || offset < -12 || offset > 14) return null;
  const source = location.source === 'gps' ? 'gps' : 'manual';
  const accuracy = source === 'gps' && location.accuracy != null && location.accuracy !== '' && Number.isFinite(Number(location.accuracy)) && Number(location.accuracy) >= 0 ? Math.min(100000, Number(location.accuracy)) : null;
  return { id: 'custom', site: city, city, region, lat, lon, elev, offset, source, accuracy };
}

export function canViewPost(post, profile) {
  if (!post) return false;
  if (post.type !== 'rukyat' || post.status === 'verified') return true;
  return Boolean(profile && (profile.id === post.user_id || canReviewPlatform(profile)));
}

async function canAccessPost(env, post, profile) {
  if (!canViewPost(post, profile)) return false;
  if (!post?.group_id) return true;
  if (!profile) return false;
  if (canReviewPlatform(profile)) return true;
  const membership = await env.falaq.prepare(
    'SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?'
  ).bind(post.group_id, profile.id).first();
  return Boolean(membership);
}

// Validate the optional transport length before parsing multipart form data.
export function uploadContentLengthStatus(header) {
  if (header === null) return 0; // Some runtimes do not expose Content-Length.
  const length = Number(header);
  if (!Number.isSafeInteger(length) || length < 1) return 400;
  return length > 3 * 1024 * 1024 + 65536 ? 413 : 0;
}

// Group data is visible only to members and authorized reviewers/admins.
export function canViewGroup(profile, isMember) {
  return Boolean(profile && (isMember || canReviewPlatform(profile)));
}

export function groupSlug(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
}


const INSTITUTION_TYPES = new Set([
  'pesantren_madrasah', 'organisasi_kemasyarakatan', 'perguruan_tinggi',
  'observatorium_komunitas', 'lembaga_pemerintah', 'lainnya',
]);

export function normalizeInstitutionApplication(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = {
    institution: [body.institution, 160],
    type: [body.type, 40],
    region: [body.region, 160],
    representative: [body.representative, 120],
    position: [body.position, 120],
    contact: [body.contact, 160],
    website: [body.website || '', 240],
    purpose: [body.purpose || '', 1000],
  };
  const values = {};
  for (const [key, [value, max]] of Object.entries(fields)) {
    if (typeof value !== 'string' || value.trim().length > max) return null;
    values[key] = value.trim();
  }
  if (!values.institution || !INSTITUTION_TYPES.has(values.type) ||
      !values.region || !values.representative || !values.position ||
      !values.contact || values.contact.length < 5) return null;
  if (values.website) {
    try {
      const url = new URL(values.website);
      if (!['http:', 'https:'].includes(url.protocol)) return null;
    } catch { return null; }
  }
  return values;
}

export function canReviewInstitutionApplication(application, profile) {
  return Boolean(application && profile &&
    canReviewPlatform(profile) &&
    application.applicant_user_id !== profile.id &&
    ['pending', 'revision'].includes(application.status));
}

// Normalize observation metadata before it enters the scientific record.
// Coordinates must be explicit; timestamps must carry a timezone/UTC offset.
export function normalizeRukyatDetails(details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) return null;
  if (!['number', 'string'].includes(typeof details.latitude) ||
      !['number', 'string'].includes(typeof details.longitude) ||
      String(details.latitude).trim() === '' || String(details.longitude).trim() === '') return null;

  const latitude = Number(details.latitude);
  const longitude = Number(details.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;

  const observedAt = typeof details.observedAt === 'string' ? details.observedAt.trim() : '';
  const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
  const observedTime = Date.parse(observedAt);
  if (!timestampPattern.test(observedAt) || !Number.isFinite(observedTime) || observedTime < 0 || observedTime > Date.now() + 60000) return null;
  const datePart = observedAt.slice(0, 10);
  const validCalendarDate = new Date(`${datePart}T12:00:00.000Z`);
  if (!Number.isFinite(validCalendarDate.getTime()) || validCalendarDate.toISOString().slice(0, 10) !== datePart) return null;

  const zoneOffsets = { WIB: 420, WITA: 480, WIT: 540 };
  const timeZone = details.timeZone;
  const offsetMatch = observedAt.match(/([+-])(\d{2}):(\d{2})$/);
  if (!Object.hasOwn(zoneOffsets, timeZone) || !offsetMatch) return null;
  const sign = offsetMatch[1] === '-' ? -1 : 1;
  const utcOffsetMinutes = sign * (Number(offsetMatch[2]) * 60 + Number(offsetMatch[3]));
  if (utcOffsetMinutes !== zoneOffsets[timeZone]) return null;

  let accuracyMeters = null;
  if (details.accuracyMeters !== null && details.accuracyMeters !== undefined && String(details.accuracyMeters).trim() !== '') {
    accuracyMeters = Number(details.accuracyMeters);
    if (!Number.isFinite(accuracyMeters) || accuracyMeters < 0 || accuracyMeters > 100000) return null;
  }

  let elevation = null;
  if (details.elevation !== null && details.elevation !== undefined && String(details.elevation).trim() !== '') {
    if (!['number', 'string'].includes(typeof details.elevation)) return null;
    elevation = Number(details.elevation);
    if (!Number.isFinite(elevation) || elevation < -500 || elevation > 9000) return null;
  }

  return {
    latitude,
    longitude,
    observedAt: new Date(observedAt).toISOString(),
    timeZone,
    utcOffsetMinutes,
    weather: String(details.weather || '').slice(0, 80),
    instrument: String(details.instrument || '').slice(0, 120),
    visibility: String(details.visibility || '').slice(0, 80),
    elevation,
    accuracyMeters,
  };
}

// Only reviewers/admins may moderate, and never their own account or report.
export function canReviewEntity(entity, item, profile) {
  if (!item || !profile || !canReviewPlatform(profile)) return false;
  if (entity === 'users') return item.id !== profile.id;
  if (entity === 'posts') return item.user_id !== profile.id;
  return false;
}

function uuid() {
  return crypto.randomUUID();
}

async function postIdentityColumns(env) {
  // Read the existing schema instead of migrating it during a public GET.
  // Lightweight D1 adapters may not expose PRAGMA; retain the current shape
  // there and let the normal query error surface if the schema is incomplete.
  const probe = env.falaq?.prepare?.('PRAGMA table_info(users)');
  if (typeof probe?.all !== 'function') return { username: true, avatarUrl: true, coverTheme: true };
  const result = await probe.all();
  const existing = new Set((result.results || []).map((column) => column.name));
  if (!existing.size) return { username: true, avatarUrl: true, coverTheme: true };
  const ownerTable = await env.falaq.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='user_owner_flags'").first();
  return { username: existing.has('username'), avatarUrl: existing.has('avatar_url'), coverTheme: existing.has('cover_theme'), ownerFlag: Boolean(ownerTable) };
}

function postIdentitySelect(alias, columns) {
  return [
    `${alias}.name AS author`,
    columns.username ? `${alias}.username AS authorUsername` : '',
    columns.avatarUrl ? `${alias}.avatar_url AS authorAvatarUrl` : '',
  ].filter(Boolean).join(',');
}

async function profileFor(request, env) {
  // Only the server-validated, HttpOnly Google session can establish identity.
  // Authorization headers and unverified browser claims are never accepted.
  const googleWho = await findGoogleSessionUser(request, env);
  if (!googleWho) return null;

  await ensureUserSchema(env.falaq);
  let profile = await findUserProfile(env.falaq, googleWho.id);
  if (!profile) return null;
  if (!profile.username) {
    await ensureUsername(env.falaq, profile.id, profile.name || profile.email);
    profile = await findUserProfile(env.falaq, profile.id);
  }
  return profile;
}

const POST_DETAIL_FIELDS = [
  'latitude', 'longitude', 'observedAt', 'timeZone', 'utcOffsetMinutes', 'weather',
  'instrument', 'visibility', 'elevation', 'accuracyMeters', 'category', 'publicationKind', 'object', 'result', 'eventAt', 'eventLocation', 'organizerGroup',
];

function publicPostDetails(value) {
  let details = value;
  if (typeof details === 'string') {
    try { details = JSON.parse(details || '{}'); } catch { details = {}; }
  }
  if (!details || typeof details !== 'object' || Array.isArray(details)) return {};
  const safe = {};
  for (const field of POST_DETAIL_FIELDS) {
    const fieldValue = details[field];
    if (fieldValue === null || ['string', 'number', 'boolean'].includes(typeof fieldValue)) safe[field] = fieldValue;
  }
  return safe;
}

async function postView(env, post, profile, { includeComments = true, includeAllComments = false, summary = null, identityColumns = null } = {}) {
  const userId = profile?.id;
  const columns = identityColumns || await postIdentityColumns(env);
  const identitySelect = postIdentitySelect('u', columns);
  const authorSelect = [
    'u.name AS name',
    columns.username ? 'u.username AS username' : '',
    columns.avatarUrl ? 'u.avatar_url AS avatar_url' : '',
    'u.role AS role',
    columns.ownerFlag ? "(SELECT is_owner FROM user_owner_flags WHERE user_id=u.id) AS is_owner" : '',
  ].filter(Boolean).join(',');
  const authorQuery = summary
    ? Promise.resolve(summary.author || null)
    : post.user_id
      ? env.falaq.prepare(`SELECT ${authorSelect} FROM users u WHERE u.id = ?`).bind(post.user_id).first()
      : null;
  const [photo, likes, commentCount, comments, liked, author] = await Promise.all([
    summary ? Promise.resolve(summary.photo || null) : env.falaq.prepare('SELECT id,sha256 FROM photos WHERE post_id = ?').bind(post.id).first(),
    summary ? Promise.resolve({ n: summary.likes || 0 }) : env.falaq.prepare('SELECT COUNT(*) AS n FROM likes WHERE post_id = ?').bind(post.id).first(),
    summary ? Promise.resolve({ n: summary.commentCount || 0 }) : env.falaq.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id = ?').bind(post.id).first(),
    includeComments
      ? env.falaq.prepare(`
          SELECT c.id,c.body AS text,c.created AS date,${identitySelect}
          FROM comments c JOIN users u ON u.id = c.user_id
          WHERE c.post_id = ? ORDER BY c.created ${includeAllComments ? '' : 'LIMIT 150'}
        `).bind(post.id).all()
      : Promise.resolve({ results: [] }),
    summary
      ? (summary.liked ? { yes: 1 } : null)
      : userId
        ? env.falaq.prepare('SELECT 1 AS yes FROM likes WHERE post_id = ? AND user_id = ?').bind(post.id, userId).first()
        : null,
    authorQuery,
  ]);
  // Legacy rows can contain arbitrary JSON. Never serialize unknown fields or
  // nested objects: only approved scalar observation metadata is public.
  const safeDetails = publicPostDetails(post.details);
  const authorName = author?.name || post.author || 'PFI';
  const authorUsername = author?.username || post.author_username || '';
  const authorAvatarUrl = author?.avatar_url || post.author_avatar_url || '';
  const commentRows = (comments?.results || []).map((comment) => ({
    id: comment.id,
    text: comment.text,
    date: comment.date,
    author: comment.author,
    ...(comment.authorUsername ? { authorUsername: comment.authorUsername } : {}),
    ...(comment.authorAvatarUrl ? { authorAvatarUrl: comment.authorAvatarUrl } : {}),
  }));
  return {
    ...safeDetails,
    id: post.id,
    author: authorName,
    authorId: post.user_id,
    ...(authorUsername ? { authorUsername } : {}),
    ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
    ...(author && effectiveRole(author) === 'owner' ? { authorRole: 'owner' } : {}),
    type: post.type,
    title: post.title,
    body: post.body,
    city: post.city,
    group: post.group_id || '',
    date: post.created,
    status: post.status,
    reviewNote: profile && (profile.id === post.user_id || canReviewPlatform(profile)) ? post.review_note : '',
    photo: photo ? `/api/photos/${photo.id}` : null,
    photoHash: photo?.sha256 || null,
    initial: authorName.split(' ').slice(0, 2).map((part) => part[0]).join(''),
    likes: likes?.n || 0,
    liked: Boolean(liked),
    commentCount: commentCount?.n || 0,
    ...(includeComments ? { comments: commentRows } : {}),
  };
}

// Feed summaries use a fixed number of queries rather than one query per card.
// The detail serializer remains the single source of truth for response fields.
async function postViews(env, posts, profile, { identityColumns = null } = {}) {
  const rows = Array.isArray(posts) ? posts : [];
  if (!rows.length) return [];
  const columns = identityColumns || await postIdentityColumns(env);
  const ids = rows.map((post) => post.id);
  const userIds = [...new Set(rows.map((post) => post.user_id).filter(Boolean))];
  const idPlaceholders = ids.map(() => '?').join(',');
  const userPlaceholders = userIds.map(() => '?').join(',');
  const authorFields = [
    'u.id', 'u.name',
    columns.username ? 'u.username' : '',
    columns.avatarUrl ? 'u.avatar_url' : '',
    'u.role',
    columns.ownerFlag ? "(SELECT is_owner FROM user_owner_flags WHERE user_id=u.id) AS is_owner" : '',
  ].filter(Boolean).join(',');
  const [photos, likes, commentCounts, authors, liked] = await Promise.all([
    env.falaq.prepare(`SELECT id,post_id,sha256 FROM photos WHERE post_id IN (${idPlaceholders})`).bind(...ids).all(),
    env.falaq.prepare(`SELECT post_id,COUNT(*) AS n FROM likes WHERE post_id IN (${idPlaceholders}) GROUP BY post_id`).bind(...ids).all(),
    env.falaq.prepare(`SELECT post_id,COUNT(*) AS n FROM comments WHERE post_id IN (${idPlaceholders}) GROUP BY post_id`).bind(...ids).all(),
    userIds.length
      ? env.falaq.prepare(`SELECT ${authorFields} FROM users u WHERE u.id IN (${userPlaceholders})`).bind(...userIds).all()
      : Promise.resolve({ results: [] }),
    profile?.id
      ? env.falaq.prepare(`SELECT post_id FROM likes WHERE post_id IN (${idPlaceholders}) AND user_id=?`).bind(...ids, profile.id).all()
      : Promise.resolve({ results: [] }),
  ]);
  const photoByPost = new Map((photos.results || []).map((photo) => [photo.post_id, photo]));
  const likeByPost = new Map((likes.results || []).map((like) => [like.post_id, like.n || 0]));
  const commentsByPost = new Map((commentCounts.results || []).map((comment) => [comment.post_id, comment.n || 0]));
  const authorById = new Map((authors.results || []).map((author) => [author.id, author]));
  const likedPosts = new Set((liked.results || []).map((like) => like.post_id));
  let institutions = [];
  try {
    const result = await env.falaq.prepare(`SELECT fp.post_id,f.slug,f.display_name AS name,f.avatar_url AS avatarUrl
      FROM institution_page_posts fp JOIN institution_pages f ON f.institution_id=fp.institution_id
      WHERE fp.post_id IN (${idPlaceholders})`).bind(...ids).all();
    institutions = result.results || [];
  } catch (error) { if (!/no such table: institution_page_posts/i.test(String(error?.message || error))) throw error; }
  const institutionByPost = new Map(institutions.map(page => [page.post_id,{slug:page.slug,name:page.name,avatarUrl:page.avatarUrl || ''}]));
  return Promise.all(rows.map(async (post) => ({...await postView(env, post, profile, {
    includeComments: false,
    summary: {
      photo: photoByPost.get(post.id) || null,
      likes: likeByPost.get(post.id) || 0,
      commentCount: commentsByPost.get(post.id) || 0,
      author: authorById.get(post.user_id) || null,
      liked: likedPosts.has(post.id),
    },
    identityColumns: columns,
  }), ...(institutionByPost.has(post.id) ? { institution:institutionByPost.get(post.id) } : {}) })));
}

async function getPosts(request, env, profile) {
  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50));
  // Pending rukyat reports are private to their author and reviewers.
  // Public visitors only see reports after a reviewer verifies them.
  const rows = profile && canReviewPlatform(profile)
    ? await env.falaq.prepare(
        'SELECT * FROM posts ORDER BY created DESC LIMIT ?'
      ).bind(limit).all()
    : profile
      ? await env.falaq.prepare(`
          SELECT * FROM posts
          WHERE (group_id IS NULL OR group_id = '' OR EXISTS (
            SELECT 1 FROM memberships m WHERE m.group_id=posts.group_id AND m.user_id=?
          ))
          AND (type != 'rukyat' OR status = 'verified' OR user_id = ?)
          ORDER BY created DESC LIMIT ?
        `).bind(profile.id, profile.id, limit).all()
      : await env.falaq.prepare(`
          SELECT * FROM posts
          WHERE (group_id IS NULL OR group_id = '') AND (type != 'rukyat' OR status = 'verified')
          ORDER BY created DESC LIMIT ?
        `).bind(limit).all();
  return json(await postViews(env, rows.results || [], profile));
}

async function uploadPostPhoto(request, env, postId) {
  const profile = await profileFor(request, env);
  if (!profile) return fail(401, 'Silakan masuk untuk mengunggah foto.');

  const post = await env.falaq.prepare(
    'SELECT id,user_id,type,group_id,details FROM posts WHERE id = ?'
  ).bind(postId).first();
  if (!post) return fail(404, 'Laporan tidak ditemukan.');
  if (post.type !== 'rukyat' && publicPostDetails(post.details).publicationKind !== 'observasi') return fail(400, 'Lampiran foto hanya tersedia untuk laporan observasi.');
  if (post.user_id !== profile.id && !canManagePlatform(profile)) {
    return fail(403, 'Anda tidak memiliki izin untuk melampirkan foto pada laporan ini.');
  }
  if (post.group_id && !await canAccessPost(env, post, profile)) {
    return fail(403, 'Anda bukan anggota kelompok laporan ini.');
  }

  const existing = await env.falaq.prepare(
    'SELECT id FROM photos WHERE post_id = ?'
  ).bind(postId).first();
  if (existing) return fail(409, 'Laporan ini sudah memiliki lampiran foto.');

  const lengthStatus = uploadContentLengthStatus(request.headers.get('content-length'));
  if (lengthStatus === 400) return fail(400, 'Header ukuran unggahan tidak valid.');
  if (lengthStatus === 413) return fail(413, 'Ukuran foto maksimal 3 MB.');
  if (!env.r2falaq || typeof env.r2falaq.put !== 'function') {
    return fail(503, 'Penyimpanan foto belum dikonfigurasi.');
  }
  let form;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'Formulir unggahan foto tidak valid.');
  }
  const file = form.get('photo');
  if (!file || typeof file.arrayBuffer !== 'function') return fail(400, 'Pilih satu berkas foto terlebih dahulu.');
  if (file.size < 1 || file.size > 3 * 1024 * 1024) return fail(413, 'Ukuran foto maksimal 3 MB.');

  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  let mime = '';
  if (starts(0xff, 0xd8, 0xff)) mime = 'image/jpeg';
  else if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) mime = 'image/png';
  else if (bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') mime = 'image/webp';
  if (!mime) return fail(415, 'Format foto harus JPEG, PNG, atau WebP.');

  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const sha256 = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
  const id = uuid();
  const objectKey = `posts/${postId}/${id}`;
  await env.r2falaq.put(objectKey, bytes, {
    httpMetadata: { contentType: mime, cacheControl: 'private, no-store' },
    customMetadata: { postId, uploadedBy: profile.id, sha256 },
  });

  try {
    await env.falaq.prepare(
      'INSERT INTO photos (id,post_id,mime,sha256,object_key,size_bytes,created) VALUES (?,?,?,?,?,?,?)'
    ).bind(id, postId, mime, sha256, objectKey, bytes.byteLength, new Date().toISOString()).run();
  } catch (error) {
    await env.r2falaq.delete(objectKey);
    throw error;
  }
  return json({ id, photo: `/api/photos/${id}`, mime, size: bytes.byteLength, sha256 }, 201);
}

async function uploadAvatar(request, env) {
  const profile = await profileFor(request, env);
  if (!profile) return fail(401, 'Silakan masuk untuk mengganti avatar.');
  if (!env.r2falaq || typeof env.r2falaq.put !== 'function') return fail(503, 'Penyimpanan avatar belum dikonfigurasi.');
  const length = request.headers.get('content-length');
  if (length !== null && (!Number.isSafeInteger(Number(length)) || Number(length) < 1)) return fail(400, 'Header ukuran unggahan tidak valid.');
  if (length !== null && Number(length) > 2 * 1024 * 1024 + 65536) return fail(413, 'Ukuran avatar maksimal 2 MB.');
  const form = await request.formData().catch(() => null);
  const file = form?.get('avatar');
  if (!file || typeof file.arrayBuffer !== 'function') return fail(400, 'Pilih satu berkas avatar terlebih dahulu.');
  if (file.size < 1 || file.size > 2 * 1024 * 1024) return fail(413, 'Ukuran avatar maksimal 2 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  let mime = '';
  if (starts(0xff, 0xd8, 0xff)) mime = 'image/jpeg';
  else if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) mime = 'image/png';
  else if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') mime = 'image/webp';
  if (!mime) return fail(415, 'Format avatar harus JPEG, PNG, atau WebP.');
  const objectKey = `avatars/${profile.id}`;
  await env.r2falaq.put(objectKey, bytes, { httpMetadata: { contentType: mime, cacheControl: 'public, no-cache' }, customMetadata: { uploadedBy: profile.id } });
  const avatarUrl = `/api/avatars/${encodeURIComponent(profile.id)}`;
  await env.falaq.prepare('UPDATE users SET avatar_url=?,updated=? WHERE id=?').bind(avatarUrl, new Date().toISOString(), profile.id).run();
  return json({ avatarUrl: `${avatarUrl}?v=${Date.now()}` }, 201);
}

async function getAvatar(env, id) {
  if (!env.r2falaq || typeof env.r2falaq.get !== 'function') return fail(503, 'Penyimpanan avatar belum dikonfigurasi.');
  const object = await env.r2falaq.get(`avatars/${id}`);
  if (!object) return fail(404, 'Avatar tidak ditemukan.');
  const headers = new Headers();
  object.writeHttpMetadata?.(headers);
  headers.set('Cache-Control', 'public, no-cache');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(object.body, { headers });
}

async function getPhoto(request, env, id) {
  const meta = await env.falaq.prepare(
    `SELECT ph.mime,ph.object_key,ph.size_bytes,p.user_id,p.status,p.type,p.group_id
     FROM photos ph JOIN posts p ON p.id = ph.post_id
     WHERE ph.id = ?`
  ).bind(id).first();
  if (!meta) return fail(404, 'Foto tidak ditemukan.');

  // Unverified field-observation photos are private. Never rely on an
  // unguessable photo ID as an authorization mechanism.
  const profile = await profileFor(request, env);
  if (!await canAccessPost(env, meta, profile)) {
    return fail(profile ? 403 : 401, 'Foto atau laporan ini tidak dapat diakses.');
  }
  const isPublic = meta.status === 'verified' && !meta.group_id;

  const object = await env.r2falaq.get(meta.object_key);
  if (!object) return fail(404, 'Berkas foto tidak ditemukan.');
  return new Response(object.body, {
    headers: {
      'content-type': meta.mime,
      'content-length': String(meta.size_bytes),
      'cache-control': isPublic ? 'public, max-age=86400' : 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const requestId = crypto.randomUUID();
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...JSON_HEADERS, allow: 'GET,POST,PUT,DELETE,OPTIONS' } });
    }

    try {
      // Cookie-authenticated mutations need a session-bound CSRF token. OAuth
      // start/callback are GET navigations and are protected by state/browser
      // binding instead.
      const csrfResponse = await guardGoogleCsrf(request, env);
      if (csrfResponse) return csrfResponse;

      if (url.pathname === '/api/auth/google/start' && request.method === 'GET') {
        return await beginGoogleLogin(request, env);
      }
      if (url.pathname === GOOGLE_CALLBACK_PATH && request.method === 'GET') {
        return await googleCallback(request, env);
      }
      if (url.pathname === '/api/auth/google/session' && request.method === 'GET') {
        return await googleSession(request, env);
      }
      if (url.pathname === '/api/auth/google/logout' && request.method === 'POST') {
        return await googleLogout(request, env);
      }

      // Permanent deletion is deliberately separate from ordinary profile and
      // moderation mutations. Every route requires the official SPA header in
      // addition to the session-bound CSRF guard above.
      if (url.pathname === '/api/account' && request.method === 'DELETE') {
        if (!deletionRequestAllowed(request)) return fail(403, 'Permintaan penghapusan tidak sah.', { code: 'CSRF_FAILED' });
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk menghapus akun Anda.');
        return await deletionResponse(async () => {
          const body = await request.json().catch(() => null);
          requireDeletionConfirmation(body, DELETE_CONFIRMATIONS.self);
          const result = await deleteAccount(env.falaq, {
            profileTable: 'users', userId: profile.id, storage: env.r2falaq, cascadeInstitutions: true,
          });
          return { ...result, sessionCleared: true };
        }).then((response) => {
          // The account and all of its server-side sessions are gone. Clear the
          // browser credentials as well so a copied old cookie cannot be reused.
          if (response.ok) {
            const cookies = clearGoogleAuthCookies(request);
            if (typeof cookies.getSetCookie === 'function') {
              for (const cookie of cookies.getSetCookie()) response.headers.append('Set-Cookie', cookie);
            } else cookies.forEach((value, key) => response.headers.append(key, value));
          }
          return response;
        });
      }

      if (url.pathname === '/api/deletion/owner' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengakses penghapusan Owner.');
        if (!isInstitutionOwner(profile)) return fail(403, 'Hanya Owner yang dapat mengelola penghapusan akun dan konten.');
        return await deletionResponse(() => ownerOverview(env.falaq, { profileTable: 'users' }));
      }

      const ownerUserMatch = url.pathname.match(/^\/api\/users\/([a-zA-Z0-9_-]+)$/);
      if (ownerUserMatch && request.method === 'DELETE') {
        if (!deletionRequestAllowed(request)) return fail(403, 'Permintaan penghapusan tidak sah.', { code: 'CSRF_FAILED' });
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengelola penghapusan akun.');
        if (!isInstitutionOwner(profile)) return fail(403, 'Hanya Owner yang dapat menghapus akun pengguna.');
        if (ownerUserMatch[1] === profile.id) return fail(409, 'Gunakan penghapusan akun saya untuk akun yang sedang masuk.', { code: 'USE_SELF_DELETION' });
        return await deletionResponse(async () => {
          const body = await request.json().catch(() => null);
          requireDeletionConfirmation(body, DELETE_CONFIRMATIONS.ownerUser);
          return await deleteAccount(env.falaq, {
            profileTable: 'users', userId: ownerUserMatch[1], storage: env.r2falaq, cascadeInstitutions: false,
          });
        });
      }

      const ownerContentMatch = url.pathname.match(/^\/api\/content\/([a-z]+)\/([a-zA-Z0-9_-]+)$/);
      if (ownerContentMatch && request.method === 'DELETE') {
        if (!deletionRequestAllowed(request)) return fail(403, 'Permintaan penghapusan tidak sah.', { code: 'CSRF_FAILED' });
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengelola penghapusan konten.');
        if (!isInstitutionOwner(profile)) return fail(403, 'Hanya Owner yang dapat menghapus konten.');
        return await deletionResponse(async () => {
          const body = await request.json().catch(() => null);
          requireDeletionConfirmation(body, DELETE_CONFIRMATIONS.ownerContent);
          const isPost = ownerContentMatch[1] === 'posts';
          const existing = isPost ? await env.falaq.prepare('SELECT user_id FROM posts WHERE id=?').bind(ownerContentMatch[2]).first() : null;
          let auditId = '';
          if (existing && existing.user_id !== profile.id) {
              auditId = uuid();
            await env.falaq.prepare('INSERT INTO post_management_audit(id,post_id,actor_id,author_id,action,reason,outcome,created) VALUES(?,?,?,?,?,?,?,?)').bind(auditId,ownerContentMatch[2],profile.id,existing.user_id||'','delete','Penghapusan via panel owner dengan konfirmasi HAPUS KONTEN','attempted',new Date().toISOString()).run();
          }
          try {
            const result = await deleteContent(env.falaq, {profileTable:'users',entity:ownerContentMatch[1],id:ownerContentMatch[2],storage:env.r2falaq});
            if (auditId) await env.falaq.prepare('UPDATE post_management_audit SET outcome=? WHERE id=?').bind(result.cleanupRequired?'storage_cleanup_required':'completed',auditId).run();
            return result;
          } catch(error) {
            if (auditId) await env.falaq.prepare("UPDATE post_management_audit SET outcome='failed' WHERE id=?").bind(auditId).run();
            throw error;
          }
        });
      }

      if (url.pathname === '/api/health' && request.method === 'GET') {
        // Report real dependency readiness without exposing credentials or IDs.
        const requiredTables = [
          'users', 'groups', 'memberships', 'group_coordinators', 'calculations',
          'posts', 'photos', 'likes', 'comments', 'reviews', 'agendas',
          'institution_applications', 'partner_institutions', 'institution_application_reviews',
          'institution_pages', 'institution_page_managers', 'institution_page_posts', 'user_owner_flags',
        ];
        const google = googleConfig(env);
        const tablesToCheck = google.configured
          ? [...requiredTables, 'google_identity_links', 'google_oauth_transactions', 'google_sessions']
          : requiredTables;
        let database = 'unavailable';
        let missingTables = [...tablesToCheck];
        let missingColumns = [];
        try {
          if (!env.falaq?.prepare) throw new Error('D1 binding is unavailable');
          const ping = await env.falaq.prepare('SELECT 1 AS ok').first();
          if (ping?.ok !== 1) throw new Error('D1 health query failed');
          database = 'ok';
          const result = await env.falaq.prepare(
            "SELECT name FROM sqlite_master WHERE type='table' AND name IN (" +
            tablesToCheck.map(() => '?').join(',') + ')'
          ).bind(...tablesToCheck).all();
          const found = new Set((result.results || []).map((row) => row.name));
          missingTables = tablesToCheck.filter((name) => !found.has(name));
          if (google.configured && !missingTables.includes('google_sessions')) {
            const columns = await env.falaq.prepare('PRAGMA table_info(google_sessions)').all();
            const columnNames = new Set((columns.results || []).map((column) => column.name));
            missingColumns = columnNames.has('csrf_hash') ? [] : ['google_sessions.csrf_hash'];
          }
        } catch (error) {
          console.error('PFI health check failed:', error?.message || error);
        }
        const authentication = google.configured ? 'google_direct_configured'
          : google.clientConfigured ? 'missing_redirect_uri' : 'missing_configuration';
        const storageConfigured = Boolean(
          env.r2falaq && typeof env.r2falaq.put === 'function' && typeof env.r2falaq.get === 'function'
        );
        const schemaReady = missingTables.length === 0 && missingColumns.length === 0;
        const ready = database === 'ok' && schemaReady && google.configured;
        return json({
          status: ready ? 'ok' : 'degraded',
          runtime: 'cloudflare-workers',
          database,
          schema: { ready: schemaReady, missingTables, ...(google.configured ? { missingColumns } : {}) },
          authentication,
          googleAuthentication: google.configured ? 'configured'
            : google.clientConfigured ? 'missing_redirect_uri' : 'missing_configuration',
          photoStorage: storageConfigured ? 'configured' : 'missing_binding',
          migrationPhase: 1,
        }, ready ? 200 : 503);
      }

      if (url.pathname === '/api/session' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return json({ account: null, groups: [], history: [] });
        const [memberships, calculations] = await Promise.all([
          env.falaq.prepare('SELECT group_id FROM memberships WHERE user_id = ?').bind(profile.id).all(),
          env.falaq.prepare('SELECT result FROM calculations WHERE user_id = ? ORDER BY created DESC LIMIT 100').bind(profile.id).all(),
        ]);
        return json({
          account: {
            id: profile.id, name: profile.name, username: profile.username, email: profile.email,
            org: profile.org, bio: profile.bio, avatarUrl: profile.avatar_url, coverTheme: profile.cover_theme, role: effectiveRole(profile),
            verification: effectiveRole(profile) === 'owner' ? 'verified' : profile.verification, reviewNote: profile.review_note,
            whatsapp: profile.whatsapp || '', onboardingRequired: Boolean(profile.onboarding_required),
            created: profile.created,
          },
          prefs: JSON.parse(profile.prefs || '{}'),
          groups: (memberships.results || []).map((row) => row.group_id),
          history: (calculations.results || []).map((row) => {
            try { return JSON.parse(row.result); } catch { return null; }
          }).filter(Boolean),
        });
      }

      if (url.pathname === '/api/hisab' && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk menggunakan Hisab.');
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object') return fail(400, 'Data permintaan tidak valid.');
        const site = normalizeHisabSite(body.site, body.location);
        if (!site) return fail(400, 'Lokasi pengamatan tidak dikenal atau koordinat lokasi khusus tidak valid.');
        const start = body.start;
        if (typeof start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(start) || start < '1900-01-01' || start > '2099-12-31') {
          return fail(400, 'Tanggal di luar rentang.');
        }
        const date = localTime(start, '12:00', site);
        if (!Number.isFinite(date.getTime()) || new Date(+date + site.offset * 3600000).toISOString().slice(0, 10) !== start) return fail(400, 'Tanggal tidak valid.');
        const period = hijri(date, site);
        if (period.day !== 1) return fail(400, 'Pilih hari pertama bulan Hijriah.');
        const method = body.method;
        if (!HISAB_METHODS.includes(method)) return fail(400, 'Metode hisab belum didukung. Gunakan perbandingan dua model dengan kriteria MABIMS.');
        const observationMode = body.observationMode ?? 'after-conjunction';
        if (!['after-conjunction','reference-eve','manual-date'].includes(observationMode)) return fail(400, 'Pilihan sunset tidak valid.');
        let result;
        try { result = calculateHisab({ start, ...period }, site, method, observationMode, body.observationDate); }
        catch (error) { if (error instanceof RangeError) return fail(422, error.message); throw error; }
        result.engine = 'Astronomy Engine 2.1.19';

        result.saved = true;
        await env.falaq.prepare(
          'INSERT INTO calculations (id,user_id,result,created) VALUES (?,?,?,?)'
        ).bind(result.id, profile.id, JSON.stringify(result), result.created).run();
        return json(result, 200);
      }

      if (url.pathname === '/api/notifications' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk melihat notifikasi.');
        const [comments, likes, reviews, activities, notices] = await Promise.all([
          env.falaq.prepare(`SELECT c.id,c.created,p.id AS post_id,p.title,u.name AS actor FROM comments c JOIN posts p ON p.id=c.post_id JOIN users u ON u.id=c.user_id WHERE p.user_id=? AND c.user_id!=? ORDER BY c.created DESC LIMIT 25`).bind(profile.id,profile.id).all(),
          env.falaq.prepare(`SELECT l.post_id,l.user_id,l.created,p.title,u.name AS actor FROM likes l JOIN posts p ON p.id=l.post_id JOIN users u ON u.id=l.user_id WHERE p.user_id=? AND l.user_id!=? ORDER BY l.created DESC LIMIT 25`).bind(profile.id,profile.id).all(),
          env.falaq.prepare(`SELECT r.id,r.created,r.decision,r.entity_id AS post_id,p.title FROM reviews r JOIN posts p ON p.id=r.entity_id WHERE r.entity='posts' AND p.user_id=? ORDER BY r.created DESC LIMIT 25`).bind(profile.id).all(),
          env.falaq.prepare(`SELECT id,title,details,created FROM posts WHERE COALESCE(group_id,'')='' AND json_valid(details) AND json_extract(details,'$.publicationKind')='agenda' AND json_extract(details,'$.eventAt')>=? AND json_extract(details,'$.eventAt')<=? ORDER BY json_extract(details,'$.eventAt') LIMIT 12`).bind(new Date().toISOString(),new Date(Date.now()+7*86400000).toISOString()).all(),
          env.falaq.prepare(`SELECT p.id,p.title,p.created,f.slug,f.display_name AS institution FROM posts p JOIN institution_page_posts ipp ON ipp.post_id=p.id JOIN institution_pages f ON f.institution_id=ipp.institution_id JOIN partner_institutions partner ON partner.id=f.institution_id WHERE partner.status='active' AND COALESCE(p.group_id,'')='' AND json_valid(p.details) AND json_extract(p.details,'$.publicationKind')='pengumuman' AND p.created>=? ORDER BY p.created DESC LIMIT 12`).bind(new Date(Date.now()-7*86400000).toISOString()).all(),
        ]);
        const items = [
          ...(comments.results || []).map(row=>({id:`comment-${row.id}`,kind:'comment',title:row.title,actor:row.actor,date:row.created,path:`komunitas/${row.post_id}`})),
          ...(likes.results || []).map(row=>({id:`like-${row.post_id}-${row.user_id}`,kind:'like',title:row.title,actor:row.actor,date:row.created,path:`komunitas/${row.post_id}`})),
          ...(reviews.results || []).map(row=>({id:`review-${row.id}`,kind:'review',title:row.title,decision:row.decision,date:row.created,path:`komunitas/${row.post_id}`})),
          ...(activities.results || []).map(row=>({id:`event-${row.id}`,kind:'event',title:row.title,date:JSON.parse(row.details).eventAt,path:`komunitas/${row.id}`})),
          ...(notices.results || []).map(row=>({id:`notice-${row.id}`,kind:'institution',title:row.title,actor:row.institution,date:row.created,path:`lembaga/${row.slug}/${row.id}`})),
        ];
        items.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
        return json(items.slice(0,50));
      }

      if (url.pathname === '/api/community-events' && request.method === 'GET') {
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
        const cursorId = url.searchParams.get('before') || '';
        if (cursorId && !/^[a-zA-Z0-9_-]{1,80}$/.test(cursorId)) return fail(400, 'Cursor kegiatan tidak valid.');
        const condition = "COALESCE(group_id,'')='' AND json_valid(details) AND json_extract(details,'$.publicationKind')='agenda'";
        let cursor = null;
        if (cursorId) {
          cursor = await env.falaq.prepare(`SELECT id,created FROM posts WHERE id=? AND ${condition}`).bind(cursorId).first();
          if (!cursor) return fail(400, 'Cursor kegiatan tidak valid.');
        }
        const rows = cursor
          ? await env.falaq.prepare(`SELECT * FROM posts WHERE ${condition} AND (created < ? OR (created = ? AND id < ?)) ORDER BY created DESC,id DESC LIMIT ?`).bind(cursor.created,cursor.created,cursor.id,limit+1).all()
          : await env.falaq.prepare(`SELECT * FROM posts WHERE ${condition} ORDER BY created DESC,id DESC LIMIT ?`).bind(limit+1).all();
        const selected = (rows.results || []).slice(0,limit);
        return json({ events: await postViews(env,selected,null), nextCursor: (rows.results || []).length > limit ? selected.at(-1).id : null });
      }

      if (url.pathname === '/api/community-events/organizers' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const rows = canManagePlatform(profile)
          ? await env.falaq.prepare('SELECT id,name FROM groups ORDER BY name').all()
          : await env.falaq.prepare('SELECT g.id,g.name FROM groups g JOIN group_coordinators c ON c.group_id=g.id WHERE c.user_id=? ORDER BY g.name').bind(profile.id).all();
        return json(rows.results || []);
      }

      if (url.pathname === '/api/editorial-posts' && request.method === 'GET') {
        const rows = await env.falaq.prepare(`SELECT p.* FROM posts p
          LEFT JOIN user_owner_flags f ON f.user_id=p.user_id
          LEFT JOIN users u ON u.id=p.user_id
          WHERE COALESCE(p.group_id,'')='' AND (
            (json_valid(p.details) AND json_extract(p.details,'$.publicationKind')='redaksi'
              AND (COALESCE(f.is_owner,0)=1 OR u.role='owner'))
            OR (p.id='panduan-pengamat' AND p.user_id IS NULL AND p.author='Redaksi PFI')
          ) ORDER BY p.created DESC,p.id DESC LIMIT 24`).all();
        return json(await postViews(env,rows.results || [],null));
      }

      if (url.pathname === '/api/posts' && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengirim laporan.');
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object') return fail(400, 'Data laporan tidak valid.');
        const type = body.type;
        if (!['rukyat','diskusi','tanya'].includes(type)) return fail(400, 'Jenis laporan tidak valid.');
        const title = String(body.title || '').trim().slice(0, 120);
        const content = String(body.body || '').trim().slice(0, 5000);
        const city = String(body.city || '').trim().slice(0, 100);
        if (!title || !content || !city) return fail(400, 'Judul, isi laporan, dan lokasi wajib diisi.');
        let details = {};
        if (body.details && typeof body.details === 'object' && !Array.isArray(body.details)) details = { ...body.details };
        // Never trust identity/type/category from caller-controlled metadata.
        delete details.publicationKind;
        delete details.category;
        if (type === 'rukyat') {
          const normalized = normalizeRukyatDetails(details);
          if (!normalized) {
            return fail(400, 'Koordinat wajib valid, waktu harus menyertakan zona waktu, dan ketinggian harus berada dalam rentang -500 hingga 9.000 meter.');
          }
          details = normalized;
        }
        if (body.publicationKind === 'agenda') {
          const event = normalizeCommunityEvent(body.details);
          if (!event || body.groupId) return fail(400, 'Data kegiatan publik tidak valid.');
          const coordinator = await env.falaq.prepare('SELECT 1 AS yes FROM group_coordinators WHERE group_id=? AND user_id=?').bind(event.organizerGroup, profile.id).first();
          if (!coordinator && !canManagePlatform(profile)) return fail(403, 'Hanya koordinator kelompok atau pengelola platform yang dapat menerbitkan kegiatan.');
          const group = await env.falaq.prepare('SELECT id FROM groups WHERE id=?').bind(event.organizerGroup).first();
          if (!group) return fail(404, 'Kelompok penyelenggara tidak ditemukan.');
          details = event;
        }
        if (body.publicationKind === 'observasi') {
          const observation = normalizeGeneralObservation(body.details);
          if (!observation) return fail(400, 'Data observasi astronomi tidak valid.');
          details = observation;
        }
        if (body.publicationKind === 'redaksi' && (effectiveRole(profile) !== 'owner' || body.groupId)) return fail(403, 'Hanya Developers PFI dapat menerbitkan redaksi publik.');
        if (body.publicationKind !== undefined && !(type === 'diskusi' && ['penelitian','artikel','observasi','agenda','redaksi'].includes(body.publicationKind))) return fail(400, 'Jenis publikasi tidak valid.');
        if (body.publicationKind) details.publicationKind = body.publicationKind;
        if (body.category !== undefined && !validCommunityCategory(body.category)) return fail(400, 'Kategori bidang ilmu tidak valid.');
        if (body.category) details.category = body.category;
        // Validate optional group membership target before writing so invalid IDs
        // return a client error instead of surfacing as an opaque D1 failure.
        let groupId = null;
        if (body.groupId) {
          groupId = String(body.groupId).slice(0, 80);
          const group = await env.falaq.prepare('SELECT id FROM groups WHERE id = ?').bind(groupId).first();
          if (!group) return fail(400, 'Kelompok tujuan tidak ditemukan.');
          const membership = await env.falaq.prepare(
            'SELECT 1 AS yes FROM memberships WHERE group_id = ? AND user_id = ?'
          ).bind(groupId, profile.id).first();
          if (!membership && !canManagePlatform(profile)) return fail(403, 'Anda belum menjadi anggota kelompok ini.');
        }

        const id = uuid();
        const created = new Date().toISOString();
        await env.falaq.prepare(`
          INSERT INTO posts (id,user_id,author,type,title,body,city,details,group_id,status,created)
          VALUES (?,?,?,?,?,?,?,?,?,?,?)
        `).bind(id, profile.id, profile.name, type, title, content, city, JSON.stringify(details), groupId, type === 'rukyat' ? 'pending' : '', created).run();
        const row = await env.falaq.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first();
        return json(await postView(env, row, profile), 201);
      }

      // Public map data is filtered before the limit, rather than losing reports
      // behind recent discussions or exposing private group observations.
      if (url.pathname === '/api/rukyat-map' && request.method === 'GET') {
        const columns = await postIdentityColumns(env);
        const mapIdentitySelect = [
          'u.name AS author_name',
          columns.username ? 'u.username AS author_username' : '',
          columns.avatarUrl ? 'u.avatar_url AS author_avatar_url' : '',
        ].filter(Boolean).join(',');
        const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 500));
        const rows = await env.falaq.prepare(`
          SELECT p.id,p.user_id,p.author,p.title,p.body,p.city,p.details,p.created,
            ${mapIdentitySelect},
            (SELECT ph.id FROM photos ph WHERE ph.post_id = p.id LIMIT 1) AS photo_id
          FROM posts p LEFT JOIN users u ON u.id = p.user_id
          WHERE p.type = 'rukyat' AND p.status = 'verified' AND (p.group_id IS NULL OR p.group_id = '')
          ORDER BY p.created DESC LIMIT ?
        `).bind(limit).all();
        return json((rows.results || []).map((row) => {
          const details = publicPostDetails(row.details);
          return {
            id: row.id, author: row.author_name || row.author, title: row.title, body: row.body, city: row.city,
            ...(row.author_username ? { authorUsername: row.author_username } : {}),
            ...(row.author_avatar_url ? { authorAvatarUrl: row.author_avatar_url } : {}),
            date: row.created, type: 'rukyat', status: 'verified', group: '',
            latitude: details.latitude, longitude: details.longitude, observedAt: details.observedAt,
            weather: details.weather, instrument: details.instrument, visibility: details.visibility,
            accuracyMeters: details.accuracyMeters, photo: row.photo_id ? `/api/photos/${row.photo_id}` : null,
          };
        }));
      }

      if (url.pathname === '/api/posts' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        return await getPosts(request, env, profile);
      }

      const researchReviewMatch = url.pathname.match(/^\/api\/posts\/([a-zA-Z0-9_-]+)\/research-review$/);
      const researchEditMatch = url.pathname.match(/^\/api\/posts\/([a-zA-Z0-9_-]+)\/research$/);
      if (researchEditMatch && request.method === 'PUT') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const post = await env.falaq.prepare('SELECT * FROM posts WHERE id=?').bind(researchEditMatch[1]).first();
        if (!post || post.user_id !== profile.id || post.type !== 'diskusi' || publicPostDetails(post.details).publicationKind !== 'penelitian') return fail(403, 'Hanya penulis yang dapat memperbaiki penelitian.');
        if (!['','revision'].includes(post.status)) return fail(409, 'Penelitian sedang ditelaah atau sudah ditelaah.');
        const body = await request.json().catch(() => null);
        const title = typeof body?.title === 'string' ? body.title.trim() : '';
        const content = typeof body?.body === 'string' ? body.body.trim() : '';
        if (title.length < 3 || title.length > 120 || content.length < 3 || content.length > 5000 || !validCommunityCategory(body?.category)) return fail(400, 'Judul, isi, atau kategori penelitian tidak valid.');
        let details = {}; try { details = JSON.parse(post.details || '{}'); } catch { /* old row */ }
        const result = await env.falaq.prepare("UPDATE posts SET title=?,body=?,details=? WHERE id=? AND status=?").bind(title,content,JSON.stringify({...details,category:body.category}),post.id,post.status).run();
        if (!result.meta?.changes) return fail(409, 'Status penelitian berubah. Muat ulang halaman.');
        return json(await postView(env,{...post,title,body:content,details:JSON.stringify({...details,category:body.category})},profile));
      }

      if (researchReviewMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const post = await env.falaq.prepare('SELECT * FROM posts WHERE id=?').bind(researchReviewMatch[1]).first();
        if (!post || post.user_id !== profile.id || post.group_id || post.type !== 'diskusi' || publicPostDetails(post.details).publicationKind !== 'penelitian') return fail(403, 'Hanya penulis penelitian publik dapat mengajukan penelaahan.');
        if (!['','revision'].includes(post.status)) return fail(409, 'Penelitian ini sudah diajukan atau ditelaah.');
        const result = await env.falaq.prepare("UPDATE posts SET status='pending',review_note='' WHERE id=? AND status=?").bind(post.id,post.status).run();
        if (!result.meta?.changes) return fail(409, 'Status penelitian berubah. Muat ulang halaman.');
        return json(await postView(env,{...post,status:'pending',review_note:''},profile));
      }

      if (url.pathname === '/api/post-management/audit' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        if (effectiveRole(profile) !== 'owner') return fail(403, 'Hanya owner dapat melihat audit pengelolaan kiriman.');
        const rows = await env.falaq.prepare('SELECT post_id,actor_id,author_id,action,reason,outcome,created FROM post_management_audit ORDER BY created DESC LIMIT 100').all();
        return json(rows.results || []);
      }

      const postDetailMatch = url.pathname.match(/^\/api\/posts\/([a-zA-Z0-9_-]+)$/);
      if (postDetailMatch && ['PUT','DELETE'].includes(request.method)) {
        if (!deletionRequestAllowed(request)) return fail(403, 'Permintaan pengelolaan kiriman tidak sah.');
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const post = await env.falaq.prepare('SELECT * FROM posts WHERE id=?').bind(postDetailMatch[1]).first();
        let institution = null;
        if (post) try { institution = await env.falaq.prepare('SELECT 1 AS yes FROM institution_page_posts WHERE post_id=?').bind(post.id).first(); }
        catch (error) { if (!/no such table: institution_page_posts/i.test(String(error?.message || error))) throw error; }
        let access, body;
        try {
          access = authorizePostChange(post,profile,{institution:Boolean(institution)});
          body = await request.json().catch(()=>null);
        } catch (error) {
          if (error instanceof PostManagementError) return fail(error.status,error.message);
          throw error;
        }
        if (request.method === 'PUT') {
          let edit;
          try { edit = normalizePostEdit(post,body,{owner:access.owner}); }
          catch (error) { if (error instanceof PostManagementError) return fail(error.status,error.message); throw error; }
          const changed = edit.title!==post.title || edit.body!==post.body || edit.details!==post.details;
          if (!changed) return fail(400, 'Tidak ada perubahan pada kiriman.');
          if (access.otherUser) {
            await env.falaq.batch([
              env.falaq.prepare('UPDATE posts SET title=?,body=?,details=?,status=?,review_note=? WHERE id=?').bind(edit.title,edit.body,edit.details,edit.status,edit.reviewNote,post.id),
              env.falaq.prepare('INSERT INTO post_management_audit(id,post_id,actor_id,author_id,action,reason,outcome,created) VALUES(?,?,?,?,?,?,?,?)').bind(uuid(),post.id,profile.id,post.user_id||'','edit',OWNER_AUDIT_REASON,'completed',new Date().toISOString()),
            ]);
          } else {
            await env.falaq.prepare('UPDATE posts SET title=?,body=?,details=?,status=?,review_note=? WHERE id=?').bind(edit.title,edit.body,edit.details,edit.status,edit.reviewNote,post.id).run();
          }
          const updated = await env.falaq.prepare('SELECT * FROM posts WHERE id=?').bind(post.id).first();
          return json(await postView(env,updated,profile));
        }
        if (body?.confirmation !== 'HAPUS KIRIMAN') return fail(400, 'Ketik HAPUS KIRIMAN untuk mengonfirmasi penghapusan.');
        let auditId = '';
        if (access.otherUser) {
          auditId = uuid();
          await env.falaq.prepare('INSERT INTO post_management_audit(id,post_id,actor_id,author_id,action,reason,outcome,created) VALUES(?,?,?,?,?,?,?,?)').bind(auditId,post.id,profile.id,post.user_id||'','delete',OWNER_AUDIT_REASON,'attempted',new Date().toISOString()).run();
        }
        try {
          const result = await deleteContent(env.falaq,{profileTable:'users',entity:'posts',id:post.id,storage:env.r2falaq});
          if (auditId) await env.falaq.prepare('UPDATE post_management_audit SET outcome=? WHERE id=?').bind(result.cleanupRequired?'storage_cleanup_required':'completed',auditId).run();
          return json(result,result.cleanupRequired?202:200);
        } catch(error) {
          if (auditId) await env.falaq.prepare("UPDATE post_management_audit SET outcome='failed' WHERE id=?").bind(auditId).run();
          if (error instanceof DeletionError) return fail(error.status,error.message,{code:error.code});
          throw error;
        }
      }


      if (postDetailMatch && request.method === 'GET') {
        const profile = await profileFor(request, env);
        const post = await env.falaq.prepare('SELECT * FROM posts WHERE id = ?').bind(postDetailMatch[1]).first();
        // Keep private/group posts indistinguishable from missing posts.
        if (!post || !await canAccessPost(env, post, profile)) return fail(404, 'Postingan tidak ditemukan.');
        const view = await postView(env, post, profile, { includeAllComments: url.searchParams.get('comments') === 'all' });
        let page = null;
        try { page = await env.falaq.prepare('SELECT f.slug,f.display_name AS name FROM institution_page_posts ipp JOIN institution_pages f ON f.institution_id=ipp.institution_id WHERE ipp.post_id=?').bind(post.id).first(); }
        catch (error) { if (!/no such table: institution_page_posts/i.test(String(error?.message || error))) throw error; }
        return json({...view,...(page?{institution:page}:{})});
      }

      const postPhotoMatch = url.pathname.match(/^\/api\/posts\/([a-zA-Z0-9_-]+)\/photo$/);
      if (postPhotoMatch && request.method === 'POST') {
        return await uploadPostPhoto(request, env, postPhotoMatch[1]);
      }

      if (url.pathname === '/api/profile/avatar' && request.method === 'POST') return await uploadAvatar(request, env);
      const avatarMatch = url.pathname.match(/^\/api\/avatars\/([a-zA-Z0-9_-]+)$/);
      if (avatarMatch && request.method === 'GET') return await getAvatar(env, avatarMatch[1]);

      const photoMatch = url.pathname.match(/^\/api\/photos\/([a-zA-Z0-9_-]+)$/);
      if (photoMatch && request.method === 'GET') return await getPhoto(request, env, photoMatch[1]);

      const likeMatch = url.pathname.match(/^\/api\/posts\/([a-zA-Z0-9_-]+)\/like$/);
      if (likeMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk menyukai postingan.');
        const post = await env.falaq.prepare('SELECT * FROM posts WHERE id = ?').bind(likeMatch[1]).first();
        if (!post || !await canAccessPost(env, post, profile)) return fail(404, 'Postingan tidak ditemukan.');
        const body = await request.json().catch(() => null);
        if (body?.liked === true) {
          await env.falaq.prepare('INSERT OR IGNORE INTO likes (post_id,user_id) VALUES (?,?)').bind(post.id, profile.id).run();
        } else {
          await env.falaq.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').bind(post.id, profile.id).run();
        }
        const row = await env.falaq.prepare('SELECT * FROM posts WHERE id = ?').bind(post.id).first();
        return json(await postView(env, row, profile));
      }

      const commentsMatch = url.pathname.match(/^\/api\/posts\/([a-zA-Z0-9_-]+)\/comments$/);
      if (commentsMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk berkomentar.');
        const post = await env.falaq.prepare('SELECT * FROM posts WHERE id = ?').bind(commentsMatch[1]).first();
        if (!post) return fail(404, 'Postingan tidak ditemukan.');
        const body = await request.json().catch(() => null);
        const value = typeof body?.text === 'string' ? body.text.trim() : '';
        if (!value || value.length > 1400) return fail(400, 'Komentar wajib diisi dan maksimal 1.400 karakter.');
        if (!await canAccessPost(env, post, profile)) return fail(404, 'Postingan tidak ditemukan.');
        await env.falaq.prepare(
          'INSERT INTO comments (id,post_id,user_id,body,created) VALUES (?,?,?,?,?)'
        ).bind(uuid(), post.id, profile.id, value, new Date().toISOString()).run();
        const updated = await env.falaq.prepare('SELECT * FROM posts WHERE id = ?').bind(post.id).first();
        return json(await postView(env, updated, profile), 201);
      }

      const groupJoinMatch = url.pathname.match(/^\/api\/groups\/([a-zA-Z0-9_-]+)$/);
      if (groupJoinMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk bergabung dengan kelompok.');
        const groupId = groupJoinMatch[1];
        const group = await env.falaq.prepare('SELECT id FROM groups WHERE id = ?').bind(groupId).first();
        if (!group) return fail(404, 'Kelompok tidak ditemukan.');
        const body = await request.json().catch(() => null);
        if (body?.join === true) {
          await env.falaq.prepare('INSERT OR IGNORE INTO memberships (group_id,user_id) VALUES (?,?)').bind(groupId, profile.id).run();
        } else {
          await env.falaq.prepare('DELETE FROM memberships WHERE group_id = ? AND user_id = ?').bind(groupId, profile.id).run();
          await env.falaq.prepare('DELETE FROM group_coordinators WHERE group_id = ? AND user_id = ?').bind(groupId, profile.id).run();
        }
        const memberships = await env.falaq.prepare('SELECT group_id FROM memberships WHERE user_id = ?').bind(profile.id).all();
        return json({ groups: (memberships.results || []).map((row) => row.group_id) });
      }

      if (url.pathname === '/api/groups' && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk membuat kelompok.');
        if (!canManagePlatform(profile)) return fail(403, 'Hanya admin atau owner yang dapat membuat kelompok.');
        const body = await request.json().catch(() => null);
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        const description = typeof body?.description === 'string' ? body.description.trim() : '';
        if (name.length < 3 || name.length > 80 || description.length > 500) {
          return fail(400, 'Nama kelompok harus 3–80 karakter dan deskripsi maksimal 500 karakter.');
        }
        const id = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
          .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
        if (!id) return fail(400, 'Nama kelompok tidak dapat dijadikan ID.');
        const created = new Date().toISOString();
        try {
          await env.falaq.batch([
            env.falaq.prepare('INSERT INTO groups (id,name,description,created) VALUES (?,?,?,?)')
              .bind(id, name, description, created),
            env.falaq.prepare('INSERT INTO memberships (group_id,user_id) VALUES (?,?)')
              .bind(id, profile.id),
            env.falaq.prepare('INSERT INTO group_coordinators (group_id,user_id,appointed) VALUES (?,?,?)')
              .bind(id, profile.id, created),
          ]);
        } catch (error) {
          if (/UNIQUE|constraint/i.test(String(error?.message || error))) {
            return fail(409, 'ID kelompok sudah digunakan. Gunakan nama kelompok yang berbeda.');
          }
          throw error;
        }
        return json({ id, name, description, members: 1 }, 201);
      }

      if (url.pathname === '/api/groups' && request.method === 'GET') {
        const rows = await env.falaq.prepare(`
          SELECT g.id,g.name,g.description,COUNT(m.user_id) AS members
          FROM groups g LEFT JOIN memberships m ON m.group_id = g.id
          GROUP BY g.id,g.name,g.description ORDER BY g.name
        `).all();
        return json(rows.results || []);
      }

      const publicProfileMatch = url.pathname.match(/^\/api\/users\/([a-z0-9-]+)$/);
      if (publicProfileMatch && request.method === 'GET') {
        const username = publicProfileMatch[1];
        const columns = await postIdentityColumns(env);
        // Older installations do not have public usernames yet. Do not migrate
        // the database during a read just to turn that route into a 500.
        if (!columns.username) return fail(404, 'Profil anggota tidak ditemukan.');
        // Public reads remain read-only on older installations. Only join the
        // owner-flag table when it already exists; never create it in a GET.
        const ownerFlag = await env.falaq.prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='user_owner_flags'"
        ).first().then((row) => row?.name === 'user_owner_flags');
        const profileFields = [
          'u.id', 'u.name', 'u.username', 'u.org', 'u.bio', 'u.role', 'u.verification', 'u.created',
          columns.avatarUrl ? 'u.avatar_url' : '',
          columns.coverTheme ? 'u.cover_theme' : '',
          ownerFlag ? 'COALESCE(f.is_owner,0) AS is_owner' : '',
        ].filter(Boolean).join(',');
        const profile = await env.falaq.prepare(`
          SELECT ${profileFields} FROM users u
          ${ownerFlag ? 'LEFT JOIN user_owner_flags f ON f.user_id=u.id' : ''}
          WHERE u.username = ?
        `).bind(username).first();
        if (!profile) return fail(404, 'Profil anggota tidak ditemukan.');
        const contribution = await env.falaq.prepare(`
          SELECT COUNT(*) AS total FROM posts
          WHERE user_id = ? AND (group_id IS NULL OR group_id = '') AND (type != 'rukyat' OR status = 'verified')
        `).bind(profile.id).first();
        return json({
          name: profile.name, username: profile.username, org: profile.org, bio: profile.bio,
          avatarUrl: profile.avatar_url || '', coverTheme: profile.cover_theme || 'orbit', role: effectiveRole(profile),
          verification: effectiveRole(profile) === 'owner' ? 'verified' : profile.verification, created: profile.created,
          contributions: Number(contribution?.total || 0),
        });
      }

      if (url.pathname === '/api/profile' && request.method === 'PUT') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengubah profil.');
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'Data profil tidak valid.');
        // Omitted fields retain their stored values. This keeps ordinary profile
        // edits and cover/avatar changes from accidentally clearing identity data.
        const rawName = body.name === undefined ? profile.name : body.name;
        const rawOrg = body.org === undefined ? profile.org : body.org;
        const rawBio = body.bio === undefined ? profile.bio : body.bio;
        const rawAvatarUrl = body.avatarUrl === undefined ? profile.avatar_url : body.avatarUrl;
        const rawCoverTheme = body.coverTheme === undefined ? profile.cover_theme : body.coverTheme;
        if ([rawName, rawOrg, rawBio, rawAvatarUrl, rawCoverTheme].some(value => typeof value !== 'string')) {
          return fail(400, 'Data profil tidak valid.');
        }
        const name = rawName.trim();
        const org = rawOrg.trim();
        const bio = rawBio.trim();
        const avatarUrl = rawAvatarUrl.trim();
        const coverTheme = rawCoverTheme || 'orbit';
        const allowedCoverThemes = ['orbit','meteors','rings','constellation'];
        if (!allowedCoverThemes.includes(coverTheme)) return fail(400, 'Pilihan sampul profil tidak valid.');
        let username = profile.username || '';
        if ('username' in body) {
          username = typeof body.username === 'string' && body.username.trim() === ''
            ? '' : normalizeUsername(body.username);
          if (username === null) return fail(400, 'Username harus 3–30 karakter dengan huruf kecil, angka, atau tanda hubung.');
        }
        let whatsapp = profile.whatsapp || '';
        if ('whatsapp' in body) {
          whatsapp = normalizeWhatsApp(body.whatsapp);
          if (whatsapp === null) return fail(400, 'Nomor WhatsApp tidak valid. Gunakan 7–15 digit dengan format internasional.');
        }
        const completeOnboarding = body.completeOnboarding === true;
        if (completeOnboarding && (!username || !whatsapp)) {
          return fail(400, 'Nama, username, dan nomor WhatsApp wajib diisi untuk menyelesaikan onboarding.');
        }
        let safeAvatarUrl = '';
        if (avatarUrl) {
          if (avatarUrl.startsWith(`/api/avatars/${encodeURIComponent(profile.id)}`)) safeAvatarUrl = avatarUrl.split('?')[0];
          else {
            try { const parsed = new URL(avatarUrl); if (parsed.protocol !== 'https:') throw new Error(); safeAvatarUrl = parsed.href; }
            catch { return fail(400, 'Avatar profil tidak valid.'); }
          }
        }
        if (name.length < 2 || name.length > 80 || org.length > 120 || bio.length > 360 || safeAvatarUrl.length > 1000) {
          return fail(400, 'Nama, organisasi, atau bio tidak sesuai batas karakter.');
        }
        const onboardingRequired = completeOnboarding ? 0 : Boolean(profile.onboarding_required) ? 1 : 0;
        try {
          await env.falaq.prepare('UPDATE users SET name=?,org=?,bio=?,avatar_url=?,cover_theme=?,username=?,whatsapp=?,onboarding_required=?,updated=? WHERE id=?')
            .bind(name, org, bio, safeAvatarUrl, coverTheme, username, whatsapp, onboardingRequired, new Date().toISOString(), profile.id).run();
        } catch (error) {
          if (/UNIQUE constraint failed:\s*users\.username|users_username_unique/i.test(String(error?.message || error))) {
            return fail(409, 'Username sudah digunakan. Pilih username lain.');
          }
          throw error;
        }
        const updated = await findUserProfile(env.falaq, profile.id);
        if (!updated) return fail(404, 'Profil tidak ditemukan.');
        return json({ id: updated.id, email: updated.email, name: updated.name, username: updated.username, org: updated.org, bio: updated.bio, avatarUrl: updated.avatar_url, coverTheme: updated.cover_theme, role: effectiveRole(updated), verification: effectiveRole(updated) === 'owner' ? 'verified' : updated.verification, reviewNote: updated.review_note, whatsapp: updated.whatsapp || '', onboardingRequired: Boolean(updated.onboarding_required), created: updated.created });
      }

      if (url.pathname === '/api/preferences' && request.method === 'PUT') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengubah preferensi.');
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'Preferensi tidak valid.');
        let current = {};
        try { current = JSON.parse(profile.prefs || '{}'); } catch { current = {}; }
        const next = { ...current };
        if ('theme' in body) {
          if (!['light','dark'].includes(body.theme)) return fail(400, 'Tema tidak valid.');
          next.theme = body.theme;
        }
        if ('mode' in body) {
          if (!['pemula','profesional'].includes(body.mode)) return fail(400, 'Mode tidak valid.');
          next.mode = body.mode;
        }
        if ('lang' in body) {
          if (!['id','en'].includes(body.lang)) return fail(400, 'Bahasa tidak valid.');
          next.lang = body.lang;
        }
        if ('site' in body) {
          if (!SITES.some((site) => site.id === body.site)) return fail(400, 'Lokasi pengamatan tidak valid.');
          next.site = body.site;
        }
        if ('notify' in body) next.notify = Boolean(body.notify);
        await env.falaq.prepare('UPDATE users SET prefs=?,updated=? WHERE id=?')
          .bind(JSON.stringify(next), new Date().toISOString(), profile.id).run();
        return json({ ok: true, prefs: next });
      }

      if (url.pathname === '/api/verification' && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengajukan verifikasi.');
        if (effectiveRole(profile) === 'owner' || ['verified','pending'].includes(profile.verification)) return fail(409, 'Permohonan sudah diajukan atau disetujui.');
        const body = await request.json().catch(() => null);
        const evidence = typeof body?.evidence === 'string' ? body.evidence.trim() : '';
        if (evidence.length < 20 || evidence.length > 1000) return fail(400, 'Keterangan bukti harus 20–1.000 karakter.');
        await env.falaq.prepare("UPDATE users SET verification='pending',evidence=?,review_note='',updated=? WHERE id=?")
          .bind(evidence, new Date().toISOString(), profile.id).run();
        return json({ status: 'pending' });
      }


      // Public institution fanpages. They are related to partner institutions,
      // not groups, and reuse the Community post/interaction contracts below.
      if (url.pathname === '/api/institution-pages/publishable' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk memilih identitas penerbit.');
        return json({ pages: await listPublishableInstitutionPages(env.falaq, profile) });
      }

      if (url.pathname === '/api/institution-pages' && request.method === 'GET') {
        return json({ pages: await listInstitutionPages(env.falaq) });
      }

      if (url.pathname === '/api/institution-owner' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        return json(await institutionOwnerDashboard(env.falaq, profile));
      }

      const institutionManageMatch = url.pathname.match(/^\/api\/institution-pages\/([a-z0-9-]+)\/manage$/);
      if (institutionManageMatch && request.method === 'GET') {
        const profile = await profileFor(request, env);
        const page = await findInstitutionPage(env.falaq, institutionManageMatch[1], { publicOnly: false });
        if (!page) return fail(404, 'Fanpage lembaga tidak ditemukan.');
        const access = await requirePageAccess(env.falaq, profile, page.institution_id);
        const comments = access.owner || access.permissions.includes('comments')
          ? await listInstitutionComments(env.falaq, page.institution_id) : undefined;
        return json({
          page: institutionPageView(page), owner: access.owner, permissions: access.permissions,
          ...(comments ? { comments } : {}),
          ...(access.owner ? {
            managers: await listInstitutionManagers(env.falaq, profile, page.slug),
            accounts: await listInstitutionOwnerAccounts(env.falaq, profile),
          } : {}),
        });
      }

      const institutionPostsMatch = url.pathname.match(/^\/api\/institution-pages\/([a-z0-9-]+)\/posts$/);
      if (institutionPostsMatch && ['GET', 'POST'].includes(request.method)) {
        const profile = await profileFor(request, env);
        const page = await findInstitutionPage(env.falaq, institutionPostsMatch[1]);
        if (!page) return fail(404, 'Fanpage lembaga tidak ditemukan.');
        if (request.method === 'POST') {
          const body = await request.json().catch(() => null);
          const post = await createInstitutionPost(env.falaq, profile, page.slug, body);
          return json(await postView(env, post, profile), 201);
        }
        const result = await listInstitutionPagePosts(env.falaq, page.institution_id, {
          limit: url.searchParams.get('limit') || 50,
          before: url.searchParams.get('before') || '',
        });
        return json({
          page: institutionPageView(page), posts: await postViews(env, result.rows, profile),
          nextCursor: result.nextCursor,
        });
      }

      const institutionPostMatch = url.pathname.match(/^\/api\/institution-pages\/([a-z0-9-]+)\/posts\/([a-zA-Z0-9_-]+)$/);
      if (institutionPostMatch && ['PUT', 'DELETE'].includes(request.method)) {
        const profile = await profileFor(request, env);
        const page = await findInstitutionPage(env.falaq, institutionPostMatch[1], { publicOnly: false });
        if (!page) return fail(404, 'Fanpage lembaga tidak ditemukan.');
        if (request.method === 'DELETE') {
          return json(await deleteInstitutionPost(env.falaq, profile, page.slug, institutionPostMatch[2]));
        }
        const body = await request.json().catch(() => null);
        const post = await updateInstitutionPost(env.falaq, profile, page.slug, institutionPostMatch[2], body);
        return json(await postView(env, post, profile));
      }

      const institutionCommentsMatch = url.pathname.match(/^\/api\/institution-pages\/([a-z0-9-]+)\/comments(?:\/([a-zA-Z0-9_-]+))?$/);
      if (institutionCommentsMatch && ['GET', 'DELETE'].includes(request.method)) {
        const profile = await profileFor(request, env);
        const page = await findInstitutionPage(env.falaq, institutionCommentsMatch[1], { publicOnly: false });
        if (!page) return fail(404, 'Fanpage lembaga tidak ditemukan.');
        const access = await requirePageAccess(env.falaq, profile, page.institution_id);
        requirePagePermission(access, 'comments');
        if (request.method === 'DELETE') {
          if (!institutionCommentsMatch[2]) return fail(400, 'Komentar wajib dipilih.');
          return json(await deleteInstitutionComment(env.falaq, profile, page.slug, institutionCommentsMatch[2]));
        }
        return json({ comments: await listInstitutionComments(env.falaq, page.institution_id) });
      }

      const institutionManagersMatch = url.pathname.match(/^\/api\/institution-pages\/([a-z0-9-]+)\/managers\/?([a-zA-Z0-9_-]*)$/);
      if (institutionManagersMatch && ['GET', 'PUT', 'DELETE'].includes(request.method)) {
        const profile = await profileFor(request, env);
        const page = await findInstitutionPage(env.falaq, institutionManagersMatch[1], { publicOnly: false });
        if (!page) return fail(404, 'Fanpage lembaga tidak ditemukan.');
        const userId = institutionManagersMatch[2];
        if (request.method === 'GET') {
          return json({ managers: await listInstitutionManagers(env.falaq, profile, page.slug) });
        }
        if (!userId) return fail(400, 'Akun page admin wajib dipilih.');
        if (request.method === 'DELETE') {
          return json(await removeInstitutionManager(env.falaq, profile, page.slug, userId));
        }
        const body = await request.json().catch(() => null);
        return json({ manager: await setInstitutionManager(env.falaq, profile, page.slug, userId, body) });
      }

      const institutionPageMatch = url.pathname.match(/^\/api\/institution-pages\/([a-z0-9-]+)$/);
      if (institutionPageMatch && ['GET', 'PUT'].includes(request.method)) {
        const profile = await profileFor(request, env);
        const slug = institutionPageMatch[1];
        if (request.method === 'PUT') {
          const body = await request.json().catch(() => null);
          const page = await updateInstitutionPage(env.falaq, profile, slug, body);
          return json({ page: institutionPageView(page) });
        }
        const page = await findInstitutionPage(env.falaq, slug);
        if (!page) return fail(404, 'Fanpage lembaga tidak ditemukan.');
        const result = await listInstitutionPagePosts(env.falaq, page.institution_id, {
          limit: url.searchParams.get('limit') || 50,
          before: url.searchParams.get('before') || '',
        });
        return json({
          page: institutionPageView(page), posts: await postViews(env, result.rows, profile),
          nextCursor: result.nextCursor,
        });
      }

      if (url.pathname === '/api/institution-applications' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk melihat pengajuan lembaga.');
        if (canReviewPlatform(profile)) {
          const rows = await env.falaq.prepare(`
            SELECT a.*,u.name AS applicant_name,u.email AS applicant_email
            FROM institution_applications a JOIN users u ON u.id=a.applicant_user_id
            WHERE a.status IN ('pending','revision') ORDER BY a.updated ASC LIMIT 100
          `).all();
          return json({ applications: rows.results || [] });
        }
        const application = await env.falaq.prepare(
          'SELECT * FROM institution_applications WHERE applicant_user_id=?'
        ).bind(profile.id).first();
        return json({ application: application || null });
      }

      if (url.pathname === '/api/institution-applications' && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk mengajukan kemitraan lembaga.');
        const body = await request.json().catch(() => null);
        const application = normalizeInstitutionApplication(body);
        if (!application) return fail(400, 'Data lembaga tidak lengkap atau tidak valid. Periksa kembali setiap kolom.');
        const existing = await env.falaq.prepare(
          'SELECT id,status FROM institution_applications WHERE applicant_user_id=?'
        ).bind(profile.id).first();
        if (existing && existing.status !== 'revision') {
          return fail(409, existing.status === 'approved'
            ? 'Lembaga Anda telah disetujui. Hubungi PFI untuk perubahan data.'
            : 'Pengajuan lembaga Anda sedang diproses atau telah ditutup.');
        }
        const duplicate = await env.falaq.prepare(
          'SELECT id FROM partner_institutions WHERE lower(name)=lower(?)'
        ).bind(application.institution).first();
        if (duplicate) return fail(409, 'Nama lembaga ini sudah tercatat sebagai mitra PFI.');
        const now = new Date().toISOString();
        if (existing) {
          await env.falaq.prepare(`
            UPDATE institution_applications SET institution_name=?,institution_type=?,region=?,
              representative_name=?,representative_position=?,official_contact=?,website=?,purpose=?,
              status='pending',review_note='',reviewed_by=NULL,reviewed_at=NULL,updated=?
            WHERE id=? AND applicant_user_id=? AND status='revision'
          `).bind(application.institution,application.type,application.region,
            application.representative,application.position,application.contact,
            application.website,application.purpose,now,existing.id,profile.id).run();
          return json({ id: existing.id, status: 'pending', resubmitted: true });
        }
        const id = uuid();
        await env.falaq.prepare(`
          INSERT INTO institution_applications
          (id,applicant_user_id,institution_name,institution_type,region,representative_name,
           representative_position,official_contact,website,purpose,status,created,updated)
          VALUES (?,?,?,?,?,?,?,?,?,?,'pending',?,?)
        `).bind(id,profile.id,application.institution,application.type,application.region,
          application.representative,application.position,application.contact,
          application.website,application.purpose,now,now).run();
        return json({ id, status: 'pending' }, 201);
      }

      const institutionReviewMatch = url.pathname.match(/^\/api\/institution-applications\/([a-zA-Z0-9_-]+)\/review$/);
      if (institutionReviewMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        if (!canReviewPlatform(profile)) return fail(403, 'Khusus Tim Validasi PFI atau owner.');
        const id = institutionReviewMatch[1];
        const application = await env.falaq.prepare(
          'SELECT * FROM institution_applications WHERE id=?'
        ).bind(id).first();
        if (!application) return fail(404, 'Pengajuan lembaga tidak ditemukan.');
        if (application.applicant_user_id === profile.id) return fail(403, 'Petugas tidak boleh memeriksa pengajuannya sendiri.');
        if (!['pending','revision'].includes(application.status)) return fail(409, 'Pengajuan ini tidak sedang menunggu pemeriksaan.');
        const body = await request.json().catch(() => null);
        const decision = body?.decision;
        const note = typeof body?.note === 'string' ? body.note.trim() : '';
        if (!['approved','revision','rejected'].includes(decision) || note.length < 8 || note.length > 1000) {
          return fail(400, 'Keputusan dan catatan pemeriksaan tidak valid.');
        }
        if (decision === 'approved') {
          const duplicate = await env.falaq.prepare(
            'SELECT id FROM partner_institutions WHERE lower(name)=lower(?)'
          ).bind(application.institution_name).first();
          if (duplicate) return fail(409, 'Nama lembaga sudah tercatat sebagai mitra.');
        }
        const now = new Date().toISOString();
        const statements = [
          env.falaq.prepare(`UPDATE institution_applications
            SET status=?,review_note=?,reviewed_by=?,reviewed_at=?,updated=? WHERE id=? AND status IN ('pending','revision')`)
            .bind(decision,note,profile.id,now,now,id),
          env.falaq.prepare(`INSERT INTO institution_application_reviews
            (id,application_id,reviewer_user_id,decision,note,created) VALUES (?,?,?,?,?,?)`)
            .bind(uuid(),id,profile.id,decision,note,now),
        ];
        if (decision === 'approved') {
          const partnerId = uuid();
          statements.push(env.falaq.prepare(`INSERT INTO partner_institutions
            (id,application_id,name,institution_type,region,official_contact,website,status,coordinator_user_id,created,updated)
            VALUES (?,?,?,?,?,?,?,'active',?,?,?)`)
            .bind(partnerId,id,application.institution_name,application.institution_type,
              application.region,application.official_contact,application.website,
              application.applicant_user_id,now,now));
          statements.push(institutionPageForApplicationStatement(env.falaq, {
            ...application, id: partnerId,
          }, now));
          statements.push(env.falaq.prepare(`INSERT INTO institution_page_managers
            (institution_id,user_id,permissions,created,updated) VALUES (?,?,?,?,?)`)
            .bind(partnerId,application.applicant_user_id,JSON.stringify(ALL_PAGE_PERMISSIONS),now,now));
        }
        await env.falaq.batch(statements);
        return json({ ok: true, status: decision });
      }

      if (url.pathname === '/api/moderation' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        if (!canReviewPlatform(profile)) return fail(403, 'Khusus petugas verifikasi atau owner.');
        const [users, posts] = await Promise.all([
          env.falaq.prepare("SELECT id,name,org,evidence,created FROM users WHERE verification='pending' ORDER BY created").all(),
          env.falaq.prepare("SELECT * FROM posts WHERE status='pending' AND (type='rukyat' OR (type='diskusi' AND COALESCE(group_id,'')='' AND json_valid(details) AND json_extract(details,'$.publicationKind')='penelitian')) ORDER BY created").all(),
        ]);
        const postRows = [];
        for (const post of posts.results || []) postRows.push(await postView(env, post, profile));
        return json({ accounts: users.results || [], posts: postRows });
      }

      const moderationMatch = url.pathname.match(/^\/api\/moderation\/([a-z]+)\/([a-zA-Z0-9_-]+)$/);
      if (moderationMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        if (!canReviewPlatform(profile)) return fail(403, 'Khusus petugas verifikasi atau owner.');
        const [, entity, id] = moderationMatch;
        if (!['users','posts'].includes(entity)) return fail(400, 'Jenis data tidak valid.');
        const body = await request.json().catch(() => null);
        const decision = body?.decision;
        const note = typeof body?.note === 'string' ? body.note.trim() : '';
        if (!['verified','revision'].includes(decision) || note.length < 8 || note.length > 1000) return fail(400, 'Keputusan atau catatan verifikasi tidak valid.');
        const table = entity;
        const item = await env.falaq.prepare(`SELECT * FROM ${table} WHERE id=?`).bind(id).first();
        const column = entity === 'users' ? 'verification' : 'status';
        if (!item || item[column] !== 'pending') return fail(409, 'Pengajuan tidak lagi menunggu tinjauan.');
        if (entity === 'posts' && item.type !== 'rukyat' && !(item.type === 'diskusi' && !item.group_id && publicPostDetails(item.details).publicationKind === 'penelitian')) return fail(400, 'Jenis kiriman tidak dapat ditelaah.');
        if (!canReviewEntity(entity, item, profile)) return fail(403, 'Petugas tidak dapat menyetujui pengajuannya sendiri.');
        await env.falaq.batch([
          env.falaq.prepare(`UPDATE ${table} SET ${column}=?,review_note=? WHERE id=?`).bind(decision, note, id),
          env.falaq.prepare('INSERT INTO reviews (id,reviewer,entity,entity_id,decision,note,created) VALUES (?,?,?,?,?,?,?)')
            .bind(uuid(), profile.id, entity, id, decision, note, new Date().toISOString()),
        ]);
        return json({ ok: true });
      }

      const groupMembersMatch = url.pathname.match(/^\/api\/groups\/([a-zA-Z0-9_-]+)\/members$/);
      if (groupMembersMatch && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk melihat anggota kelompok.');
        const groupId = groupMembersMatch[1];
        const group = await env.falaq.prepare('SELECT id,name,description FROM groups WHERE id=?').bind(groupId).first();
        if (!group) return fail(404, 'Kelompok tidak ditemukan.');
        const membership = await env.falaq.prepare(
          'SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?'
        ).bind(groupId, profile.id).first();
        if (!canViewGroup(profile, Boolean(membership))) return fail(403, 'Anda bukan anggota kelompok ini.');
        const [coord, rows] = await Promise.all([
          env.falaq.prepare('SELECT user_id FROM group_coordinators WHERE group_id=?').bind(groupId).first(),
          env.falaq.prepare(`SELECT u.id,u.name,u.org,u.bio,
            CASE WHEN COALESCE(f.is_owner,0)=1 THEN 'owner' ELSE u.role END AS role,
            u.verification
            FROM memberships m JOIN users u ON u.id=m.user_id
            LEFT JOIN user_owner_flags f ON f.user_id=u.id
            WHERE m.group_id=? ORDER BY u.name`).bind(groupId).all(),
        ]);
        return json({ group: group.id, name: group.name, description: group.description, coordinator: coord?.user_id || null,
          members: (rows.results || []).map((u) => ({ ...u, isCoordinator: coord?.user_id === u.id })) });
      }

      const groupPostsMatch = url.pathname.match(/^\/api\/groups\/([a-zA-Z0-9_-]+)\/posts$/);
      if (groupPostsMatch && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk untuk melihat postingan kelompok.');
        const groupId = groupPostsMatch[1];
        const group = await env.falaq.prepare('SELECT id FROM groups WHERE id=?').bind(groupId).first();
        if (!group) return fail(404, 'Kelompok tidak ditemukan.');
        const membership = await env.falaq.prepare(
          'SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?'
        ).bind(groupId, profile.id).first();
        if (!canViewGroup(profile, Boolean(membership))) return fail(403, 'Anda bukan anggota kelompok ini.');
        const rows = profile && canReviewPlatform(profile)
          ? await env.falaq.prepare('SELECT * FROM posts WHERE group_id=? ORDER BY created DESC LIMIT 100').bind(groupId).all()
          : profile
            ? await env.falaq.prepare("SELECT * FROM posts WHERE group_id=? AND (type!='rukyat' OR status='verified' OR user_id=?) ORDER BY created DESC LIMIT 100").bind(groupId, profile.id).all()
            : await env.falaq.prepare("SELECT * FROM posts WHERE group_id=? AND (type!='rukyat' OR status='verified') ORDER BY created DESC LIMIT 100").bind(groupId).all();
        const result = [];
        for (const post of rows.results || []) result.push(await postView(env, post, profile));
        return json(result);
      }

      const groupCoordinatorMatch = url.pathname.match(/^\/api\/groups\/([a-zA-Z0-9_-]+)\/coordinator$/);
      if (groupCoordinatorMatch && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const groupId = groupCoordinatorMatch[1];
        const member = await env.falaq.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').bind(groupId, profile.id).first();
        if (!member) return fail(403, 'Anda belum menjadi anggota kelompok ini.');
        await env.falaq.prepare(`INSERT INTO group_coordinators (group_id,user_id,appointed)
          SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM memberships WHERE group_id=? AND user_id=?)
          ON CONFLICT(group_id) DO NOTHING`)
          .bind(groupId, profile.id, new Date().toISOString(), groupId, profile.id).run();
        const existing = await env.falaq.prepare('SELECT user_id FROM group_coordinators WHERE group_id=?').bind(groupId).first();
        if (existing?.user_id !== profile.id) return fail(409, 'Kelompok ini sudah memiliki koordinator atau keanggotaan berubah.');
        return json({ ok: true, group: groupId, coordinator: profile.id });
      }

      if (groupCoordinatorMatch && request.method === 'PUT') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const groupId = groupCoordinatorMatch[1];
        const body = await request.json().catch(() => null);
        const target = typeof body?.userId === 'string' ? body.userId.trim() : '';
        if (!target || target.length > 200 || target === profile.id) return fail(400, 'Pilih anggota lain sebagai koordinator.');
        // Compare and update in one D1 statement so concurrent transfers cannot overwrite each other.
        const result = await env.falaq.prepare(`UPDATE group_coordinators SET user_id=?, appointed=?
          WHERE group_id=? AND user_id=?
          AND EXISTS (SELECT 1 FROM memberships WHERE group_id=? AND user_id=?)
          AND EXISTS (SELECT 1 FROM memberships WHERE group_id=? AND user_id=?)`)
          .bind(target, new Date().toISOString(), groupId, profile.id, groupId, profile.id, groupId, target).run();
        if (!result.meta?.changes) return fail(403, 'Hanya koordinator saat ini yang dapat menunjuk anggota kelompok lain.');
        return json({ ok: true, group: groupId, coordinator: target });
      }

      if (url.pathname === '/api/agendas' && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const memberships = await env.falaq.prepare('SELECT group_id FROM memberships WHERE user_id=?').bind(profile.id).all();
        const ids = (memberships.results || []).map((row) => row.group_id);
        if (!ids.length) return json([]);
        const placeholders = ids.map(() => '?').join(',');
        const rows = await env.falaq.prepare(`SELECT a.*,u.name AS creator_name FROM agendas a JOIN users u ON u.id=a.created_by
          WHERE a.group_id IN (${placeholders}) ORDER BY a.date ASC`).bind(...ids).all();
        return json((rows.results || []).map((a) => ({ id:a.id, group:a.group_id, groupName:a.group_id, title:a.title, body:a.body, date:a.date, location:a.location, createdBy:a.created_by, creatorName:a.creator_name, created:a.created })));
      }

      const agendaMatch = url.pathname.match(/^\/api\/agendas\/([a-zA-Z0-9_-]+)$/);
      if (agendaMatch && request.method === 'GET') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const agenda = await env.falaq.prepare('SELECT a.*,u.name AS creator_name FROM agendas a JOIN users u ON u.id=a.created_by WHERE a.id=?').bind(agendaMatch[1]).first();
        if (!agenda) return fail(404, 'Agenda tidak ditemukan.');
        const member = await env.falaq.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').bind(agenda.group_id, profile.id).first();
        if (!member) return fail(403, 'Anda bukan anggota kelompok ini.');
        return json({ id:agenda.id, group:agenda.group_id, groupName:agenda.group_id, title:agenda.title, body:agenda.body, date:agenda.date, location:agenda.location, createdBy:agenda.created_by, creatorName:agenda.creator_name, created:agenda.created });
      }

      if (url.pathname === '/api/agendas' && request.method === 'POST') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const body = await request.json().catch(() => null);
        const groupId = typeof body?.group === 'string' ? body.group : '';
        const title = typeof body?.title === 'string' ? body.title.trim() : '';
        const content = typeof body?.body === 'string' ? body.body.trim() : '';
        const date = typeof body?.date === 'string' ? body.date : '';
        const location = typeof body?.location === 'string' ? body.location.trim() : '';
        const validAgendaDate = new Date(`${date}T12:00:00.000Z`);
        if (!title || title.length > 130 || content.length < 3 || content.length > 1000 || location.length > 100 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1900-01-01' || date > '2099-12-31' || !Number.isFinite(validAgendaDate.getTime()) || validAgendaDate.toISOString().slice(0, 10) !== date) return fail(400, 'Data agenda tidak valid.');
        const member = await env.falaq.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').bind(groupId, profile.id).first();
        if (!member) return fail(403, 'Anda bukan anggota kelompok ini.');
        const coord = await env.falaq.prepare('SELECT 1 AS yes FROM group_coordinators WHERE group_id=? AND user_id=?').bind(groupId, profile.id).first();
        if (!coord) return fail(403, 'Hanya koordinator yang dapat membuat agenda.');
        const id = uuid();
        const created = new Date().toISOString();
        await env.falaq.prepare('INSERT INTO agendas (id,group_id,title,body,date,location,created_by,created) VALUES (?,?,?,?,?,?,?,?)')
          .bind(id, groupId, title, content, date, location, profile.id, created).run();
        return json({ id, group: groupId, title, body: content, date, location, createdBy: profile.id, creatorName: profile.name, created }, 201);
      }

      if (agendaMatch && request.method === 'DELETE') {
        const profile = await profileFor(request, env);
        if (!profile) return fail(401, 'Silakan masuk.');
        const agenda = await env.falaq.prepare('SELECT * FROM agendas WHERE id=?').bind(agendaMatch[1]).first();
        if (!agenda) return fail(404, 'Agenda tidak ditemukan.');
        const member = await env.falaq.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').bind(agenda.group_id, profile.id).first();
        const coord = await env.falaq.prepare('SELECT 1 AS yes FROM group_coordinators WHERE group_id=? AND user_id=?').bind(agenda.group_id, profile.id).first();
        if (!member || !coord || agenda.created_by !== profile.id) return fail(403, 'Hanya koordinator pembuat agenda yang masih menjadi anggota dapat menghapusnya.');
        await env.falaq.prepare('DELETE FROM agendas WHERE id=?').bind(agenda.id).run();
        return json({ ok: true });
      }

      // Fail explicitly rather than silently sending unsupported writes to a
      // partially migrated backend. Remaining endpoints are ported in phases.
      if (url.pathname.startsWith('/api/')) {
        return fail(501, 'Fitur ini sedang dalam proses migrasi ke Cloudflare Workers.');
      }

      return await env.ASSETS.fetch(request);
    } catch (error) {
      if (error instanceof FanpageError) return fail(error.status, error.message);
      const diagnostic = publicDiagnostic(error);
      console.error('PFI Worker error', {
        requestId,
        method: request.method,
        path: url.pathname,
        code: diagnostic.code,
        message: error?.message || String(error),
        stack: error?.stack,
        cause: error?.cause,
      });
      return fail(500, 'Layanan PFI belum dapat menyelesaikan permintaan.', {
        ...diagnostic,
        requestId,
      });
    }
  },
};
