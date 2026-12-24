// Permanent deletion primitives shared by the Cloudflare Worker and legacy
// SQLite server. HTTP handlers are responsible for identity, Owner authorization,
// session-bound CSRF, and the explicit confirmation phrase.
//
// D1 executes the prepared statements in one batch. A raw node:sqlite database
// uses a savepoint instead, so the same planner is atomic in both runtimes.
import { effectiveRole } from './user-schema.js';

export class DeletionError extends Error {
  constructor(status, message, { code = 'DELETION_FAILED', details = {} } = {}) {
    super(message);
    this.name = 'DeletionError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const DELETE_CONFIRMATIONS = Object.freeze({
  self: 'HAPUS AKUN SAYA',
  ownerUser: 'HAPUS AKUN PENGGUNA',
  ownerContent: 'HAPUS KONTEN',
});

export function requireDeletionConfirmation(body, expected) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || body.confirmation !== expected) {
    throw new DeletionError(400, `Ketik "${expected}" untuk mengonfirmasi penghapusan permanen.`, {
      code: 'CONFIRMATION_REQUIRED',
    });
  }
}

const PROFILE_TABLES = new Set(['users', 'accounts']);
const CONTENT_ENTITIES = new Set(['posts', 'comments', 'photos', 'institutions', 'agendas']);
// D1 exposes internal tables such as _cf_KV through sqlite_master but forbids
// inspecting them in a Worker (SQLITE_AUTH). Only application tables can be
// involved in a deletion plan; never PRAGMA or DELETE platform internals.
const DELETION_TABLES = new Set([
  'users','accounts','posts','photos','comments','likes','reviews','agendas',
  'calculations','memberships','group_coordinators','group_members',
  'institution_application_reviews','institution_applications',
  'institution_page_managers','institution_page_posts','institution_pages',
  'partner_institutions','google_identity_links','google_oauth_transactions',
  'google_sessions','sessions','profile_avatars','user_owner_flags',
]);
const CHUNK_SIZE = 100;
const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
const placeholders = (values) => values.map(() => '?').join(',');
const chunks = (values, size = CHUNK_SIZE) => {
  const result = [];
  const items = [...values];
  for (let index = 0; index < items.length; index += size) result.push(items.slice(index, index + size));
  return result;
};
const isRawSqlite = (database) => Boolean(
  database && typeof database.exec === 'function' && typeof database.prepare === 'function'
  && typeof database.batch !== 'function'
);
function enforceForeignKeys(database) {
  if (!isRawSqlite(database)) return;
  database.exec('PRAGMA foreign_keys=ON');
  const status = database.prepare('PRAGMA foreign_keys').get();
  if (!status || Number(status.foreign_keys) !== 1) {
    throw new DeletionError(500, 'Foreign key enforcement tidak tersedia; penghapusan dibatalkan.');
  }
}
let savepointSequence = 0;

async function all(database, sql, args = []) {
  if (isRawSqlite(database)) return database.prepare(sql).all(...args);
  const prepared = database.prepare(sql);
  const statement = args.length ? prepared.bind(...args) : prepared;
  const result = await statement.all();
  return Array.isArray(result) ? result : (result?.results || []);
}

async function first(database, sql, args = []) {
  if (isRawSqlite(database)) return database.prepare(sql).get(...args) || null;
  const prepared = database.prepare(sql);
  const statement = args.length ? prepared.bind(...args) : prepared;
  return await statement.first() || null;
}

function statement(database, sql, args = []) {
  if (isRawSqlite(database)) return { sql, args };
  const prepared = database.prepare(sql);
  return args.length ? prepared.bind(...args) : prepared;
}

async function batch(database, statements) {
  if (!statements.length) throw new DeletionError(500, 'Tidak ada perubahan yang dapat diterapkan.');
  if (isRawSqlite(database)) {
    // A savepoint also works when a legacy route already has an outer
    // transaction. Unlike independent writes, every statement rolls back together.
    const savepoint = `pfi_deletion_${++savepointSequence}`;
    database.exec(`SAVEPOINT ${savepoint}`);
    try {
      for (const item of statements) database.prepare(item.sql).run(...item.args);
      database.exec(`RELEASE ${savepoint}`);
      return [];
    } catch (error) {
      try {
        database.exec(`ROLLBACK TO ${savepoint}`);
        database.exec(`RELEASE ${savepoint}`);
      } catch { /* preserve the original SQLite error */ }
      throw error;
    }
  }
  // Never fall back to independent writes: a partial account deletion is unsafe.
  if (typeof database.batch !== 'function') {
    throw new DeletionError(500, 'Transaksi basis data tidak tersedia; penghapusan dibatalkan.');
  }
  return await database.batch(statements);
}

async function readSchema(database) {
  const rows = await all(database, "SELECT name FROM sqlite_master WHERE type='table'");
  const tables = new Set(rows.map((row) => row.name).filter((name) => DELETION_TABLES.has(name)));
  const columns = {};
  for (const table of tables) {
    const info = await all(database, `PRAGMA table_info(${quote(table)})`);
    columns[table] = new Set(info.map((column) => column.name));
  }
  return { tables, columns };
}

function has(schema, table, column) {
  return schema.tables.has(table) && Boolean(schema.columns[table]?.has(column));
}

function eq(column, value) {
  return value === null || value === undefined ? null : { column, values: [value] };
}

function inValues(column, values) {
  return values?.size ? { column, values: [...values] } : null;
}

function addDelete(statements, database, schema, table, conditions) {
  if (!schema.tables.has(table)) return;
  for (const condition of conditions) {
    if (!condition || !schema.columns[table]?.has(condition.column)) continue;
    for (const chunk of chunks(condition.values)) {
      statements.push(statement(database,
        `DELETE FROM ${quote(table)} WHERE ${quote(condition.column)} IN (${placeholders(chunk)})`, chunk));
    }
  }
}

function addSql(statements, database, schema, table, sql, args, requiredColumns = []) {
  if (!schema.tables.has(table) || !requiredColumns.every((column) => has(schema, table, column))) return;
  statements.push(statement(database, sql, args));
}

function ownerGuard(schema, userId) {
  const clauses = [];
  const args = [];
  const hasApplications = has(schema, 'institution_applications', 'id') && has(schema, 'institution_applications', 'applicant_user_id');
  if (hasApplications) {
    clauses.push(has(schema, 'institution_applications', 'status')
      ? "EXISTS (SELECT 1 FROM institution_applications WHERE applicant_user_id=? AND status='approved')"
      : 'EXISTS (SELECT 1 FROM institution_applications WHERE applicant_user_id=?)');
    args.push(userId);
  }
  if (has(schema, 'partner_institutions', 'id')) {
    if (has(schema, 'partner_institutions', 'coordinator_user_id')) {
      clauses.push('EXISTS (SELECT 1 FROM partner_institutions WHERE coordinator_user_id=?)');
      args.push(userId);
    }
    if (has(schema, 'partner_institutions', 'application_id') && hasApplications) {
      clauses.push('EXISTS (SELECT 1 FROM partner_institutions p WHERE p.application_id IN (SELECT id FROM institution_applications WHERE applicant_user_id=?))');
      args.push(userId);
    }
    if (has(schema, 'institution_page_managers', 'user_id') && has(schema, 'institution_page_managers', 'institution_id')) {
      clauses.push('EXISTS (SELECT 1 FROM partner_institutions p WHERE p.id IN (SELECT institution_id FROM institution_page_managers WHERE user_id=?))');
      args.push(userId);
    }
  }
  return { sql: clauses.join(' OR '), args };
}

function buildStatements(database, schema, plan) {
  const statements = [];
  const userId = plan.userId || null;
  const postIds = plan.postIds || new Set();
  const institutionIds = plan.institutionIds || new Set();
  const applicationIds = plan.applicationIds || new Set();
  const photoIds = plan.photoIds || new Set();
  const commentIds = plan.commentIds || new Set();
  const agendaIds = plan.agendaIds || new Set();
  const add = (table, conditions) => addDelete(statements, database, schema, table, conditions);

  // Restrictive audit/review references must be removed before their users or
  // applications. Legacy moderation calls account reviews "accounts" while D1
  // calls them "users"; removing both is harmless on either schema.
  add('institution_application_reviews', [
    eq('reviewer_user_id', userId),
    inValues('application_id', applicationIds),
  ]);
  add('reviews', [eq('reviewer', userId)]);
  if (userId) {
    addSql(statements, database, schema, 'reviews',
      "DELETE FROM reviews WHERE entity IN ('users','accounts') AND entity_id=?", [userId], ['entity', 'entity_id']);
  }
  if (postIds.size && has(schema, 'reviews', 'entity') && has(schema, 'reviews', 'entity_id')) {
    for (const chunk of chunks(postIds)) {
      statements.push(statement(database,
        `DELETE FROM reviews WHERE entity='posts' AND entity_id IN (${placeholders(chunk)})`, chunk));
    }
  }
  if (userId && has(schema, 'institution_applications', 'reviewed_by')) {
    statements.push(statement(database,
      'UPDATE institution_applications SET reviewed_by=NULL WHERE reviewed_by=?', [userId]));
  }
  if (userId && has(schema, 'partner_institutions', 'coordinator_user_id')) {
    statements.push(statement(database,
      'UPDATE partner_institutions SET coordinator_user_id=NULL WHERE coordinator_user_id=?', [userId]));
  }

  // Fanpage links and interaction rows precede their posts and institutions.
  add('institution_page_posts', [
    eq('created_by', userId),
    inValues('institution_id', institutionIds),
    inValues('post_id', postIds),
  ]);
  add('comments', [eq('user_id', userId), inValues('post_id', postIds), inValues('id', commentIds)]);
  add('likes', [eq('user_id', userId), inValues('post_id', postIds)]);
  add('photos', [inValues('post_id', postIds), inValues('id', photoIds)]);
  add('institution_page_managers', [eq('user_id', userId), inValues('institution_id', institutionIds)]);
  add('institution_pages', [inValues('institution_id', institutionIds)]);

  // Explicit post deletion is required because both schemas use restrictive or
  // SET NULL user references. Photos/BLOBs are deleted before their posts.
  add('posts', [eq('user_id', userId), inValues('id', postIds)]);
  add('agendas', [eq('created_by', userId), inValues('id', agendaIds)]);
  add('calculations', [eq('user_id', userId)]);
  add('memberships', [eq('user_id', userId)]);
  add('group_coordinators', [eq('user_id', userId)]);

  // partner_institutions.application_id is restrictive in legacy SQLite, so
  // partners must precede applications. Fanpage rows were removed above.
  add('partner_institutions', plan.ownerSeparate
    ? [inValues('id', institutionIds)]
    : [inValues('id', institutionIds), inValues('application_id', applicationIds)]);
  if (plan.ownerSeparate && has(schema, 'institution_applications', 'status')) {
    // Never delete an approved application in non-cascade mode. If one appears
    // or changes status after planning, the conditional profile DELETE and the
    // post-delete assertion below roll back the entire batch instead.
    statements.push(statement(database,
      "DELETE FROM institution_applications WHERE applicant_user_id=? AND (status IS NULL OR status != 'approved')", [userId]));
  } else {
    add('institution_applications', plan.ownerSeparate
      ? [inValues('id', applicationIds)]
      : [eq('applicant_user_id', userId), inValues('id', applicationIds)]);
  }

  // Account-owned authentication and profile data. These deletes are explicit
  // as well as cascading where supported, which also covers legacy SQLite.
  add('google_identity_links', [eq('user_id', userId)]);
  add('google_oauth_transactions', [eq('user_id', userId)]);
  add('google_sessions', [eq('user_id', userId)]);
  add('sessions', [eq('user_id', userId)]);
  add('profile_avatars', [eq('user_id', userId)]);
  add('user_owner_flags', [eq('user_id', userId)]);

  if (userId) {
    if (!has(schema, plan.profileTable, 'id')) {
      throw new DeletionError(500, 'Skema akun tidak lengkap; penghapusan dibatalkan.');
    }
    const table = quote(plan.profileTable);
    let sql = `DELETE FROM ${table} WHERE id=?`;
    const args = [userId];
    if (plan.ownerSeparate) {
      const guard = ownerGuard(schema, userId);
      if (guard.sql) {
        sql += ` AND NOT (${guard.sql})`;
        args.push(...guard.args);
      }
    }
    statements.push(statement(database, sql, args));
    // Post-delete assertion: if a concurrent guard prevented the DELETE, the
    // SELECT still finds the row and the INSERT violates its PK/NOT NULL
    // constraints, rolling back the whole batch. After a successful DELETE it
    // selects zero rows and is a no-op. This also protects against triggers
    // that silently ignore the destructive statement.
    statements.push(statement(database, `INSERT INTO ${table}(id) SELECT id FROM ${table} WHERE id=?`, [userId]));
  }
  return statements;
}

async function rowsForIds(database, sql, ids) {
  const rows = [];
  for (const chunk of chunks(ids)) rows.push(...await all(database, sql.replace('__IDS__', placeholders(chunk)), chunk));
  return rows;
}

async function collectPhotoIds(database, schema, plan) {
  if (!has(schema, 'photos', 'id')) return;
  if (plan.postIds?.size && has(schema, 'photos', 'post_id')) {
    const rows = await rowsForIds(database, 'SELECT id FROM photos WHERE post_id IN (__IDS__)', plan.postIds);
    rows.forEach((row) => plan.photoIds.add(row.id));
  }
}

async function collectCommentAndAgendaIds(database, schema, plan) {
  if (plan.userId && has(schema, 'comments', 'user_id')) {
    const rows = await all(database, 'SELECT id FROM comments WHERE user_id=?', [plan.userId]);
    rows.forEach((row) => plan.commentIds.add(row.id));
  }
  if (plan.postIds?.size && has(schema, 'comments', 'post_id')) {
    const rows = await rowsForIds(database, 'SELECT id FROM comments WHERE post_id IN (__IDS__)', plan.postIds);
    rows.forEach((row) => plan.commentIds.add(row.id));
  }
  if (plan.userId && has(schema, 'agendas', 'created_by')) {
    const rows = await all(database, 'SELECT id FROM agendas WHERE created_by=?', [plan.userId]);
    rows.forEach((row) => plan.agendaIds.add(row.id));
  }
}

async function photoKeys(database, schema, plan) {
  if (!has(schema, 'photos', 'id')) return [];
  const rows = new Map();
  const fields = [
    'id',
    ...(has(schema, 'photos', 'post_id') ? ['post_id'] : []),
    ...(has(schema, 'photos', 'object_key') ? ['object_key'] : []),
  ].join(',');
  const addRows = (items) => items.forEach((row) => rows.set(row.id, row));
  if (plan.postIds?.size && has(schema, 'photos', 'post_id')) {
    addRows(await rowsForIds(database, `SELECT ${fields} FROM photos WHERE post_id IN (__IDS__)`, plan.postIds));
  }
  if (plan.photoIds?.size) {
    addRows(await rowsForIds(database, `SELECT ${fields} FROM photos WHERE id IN (__IDS__)`, plan.photoIds));
  }
  const keys = new Set();
  for (const row of rows.values()) {
    if (typeof row.object_key === 'string' && row.object_key.length > 0 && row.object_key.length <= 2048) {
      keys.add(row.object_key);
    } else if (plan.profileTable === 'users' && row.post_id && row.id) {
      // Early D1 installations used the upload convention before object_key was
      // added. Derive only that known key shape; never guess legacy BLOB keys.
      // Deriving even without a binding makes the missing-storage check fail
      // closed instead of silently leaving an object behind.
      keys.add(`posts/${row.post_id}/${row.id}`);
    }
  }
  return [...keys];
}

async function cleanupStorage(storage, keys) {
  if (!keys.length) return { attempted: 0, failed: 0 };
  const results = await Promise.allSettled(keys.map((key) => Promise.resolve().then(() => storage.delete(key))));
  return { attempted: keys.length, failed: results.filter((result) => result.status === 'rejected').length };
}

async function executePlan(database, schema, plan, storage) {
  const canDeleteObjects = Boolean(storage && typeof storage.delete === 'function');
  const keys = await photoKeys(database, schema, plan);
  if (plan.avatarKey) keys.push(plan.avatarKey);
  const uniqueKeys = [...new Set(keys)];
  if (uniqueKeys.length && !canDeleteObjects) {
    throw new DeletionError(503, 'Penyimpanan objek belum tersedia; penghapusan dibatalkan agar foto/avatar tidak terlantar.', {
      code: 'STORAGE_UNAVAILABLE',
    });
  }
  const statements = buildStatements(database, schema, plan);
  try {
    await batch(database, statements);
  } catch (error) {
    const message = String(error?.message || error || '');
    const profileConstraint = plan.ownerSeparate && new RegExp(
      `(?:UNIQUE|NOT NULL|PRIMARY KEY) constraint failed:\\s*${plan.profileTable}\\.`, 'i',
    ).test(message);
    if (profileConstraint) {
      throw new DeletionError(409,
        'Lembaga atau pengajuan approved muncul selama penghapusan. Owner harus meninjau ulang data tersebut.',
        { code: 'INSTITUTIONS_REMAIN' });
    }
    throw error;
  }
  // R2 has no distributed transaction with D1. Commit the database first, then
  // remove objects and report any failure explicitly instead of hiding it.
  const storageCleanup = await cleanupStorage(storage, uniqueKeys);
  const cleanupRequired = storageCleanup.failed > 0;
  return {
    // The database commit is durable even when R2 cannot be reached. A 202 is
    // selected by the HTTP layer so this is never reported as a fully clean
    // permanent deletion; callers can see that object cleanup still needs work.
    ok: !cleanupRequired,
    databaseDeleted: true,
    cleanupRequired,
    deletedPosts: plan.postIds?.size || 0,
    deletedInstitutions: plan.institutionIds?.size || 0,
    deletedApplications: plan.applicationIds?.size || 0,
    deletedPhotos: plan.photoIds?.size || 0,
    deletedComments: plan.commentIds?.size || 0,
    deletedAgendas: plan.agendaIds?.size || 0,
    storageCleanup,
    ...(storageCleanup.failed ? { warning: 'Sebagian objek penyimpanan gagal dihapus dan perlu dibersihkan ulang.' } : {}),
  };
}

async function associatedPartners(database, schema, userId) {
  if (!has(schema, 'partner_institutions', 'id')) return [];
  const clauses = [];
  const args = [];
  if (has(schema, 'partner_institutions', 'coordinator_user_id')) {
    clauses.push('p.coordinator_user_id=?');
    args.push(userId);
  }
  if (has(schema, 'institution_applications', 'applicant_user_id') && has(schema, 'institution_applications', 'id')) {
    clauses.push('p.application_id IN (SELECT id FROM institution_applications WHERE applicant_user_id=?)');
    args.push(userId);
  }
  if (has(schema, 'institution_page_managers', 'user_id') && has(schema, 'institution_page_managers', 'institution_id')) {
    clauses.push('p.id IN (SELECT institution_id FROM institution_page_managers WHERE user_id=?)');
    args.push(userId);
  }
  if (!clauses.length) return [];
  const application = has(schema, 'partner_institutions', 'application_id') ? 'p.application_id' : 'NULL AS application_id';
  return await all(database,
    `SELECT DISTINCT p.id,${application} FROM partner_institutions p WHERE ${clauses.join(' OR ')}`, args);
}

async function partnersForApplications(database, schema, applicationIds) {
  if (!applicationIds.size || !has(schema, 'partner_institutions', 'id')) return [];
  if (!has(schema, 'partner_institutions', 'application_id')) return [];
  return await rowsForIds(database,
    'SELECT id,application_id FROM partner_institutions WHERE application_id IN (__IDS__)', applicationIds);
}

async function accountPlan(database, schema, userId, profileTable, target, { cascadeInstitutions, storage }) {
  const plan = {
    userId, profileTable, ownerSeparate: !cascadeInstitutions,
    postIds: new Set(), institutionIds: new Set(), applicationIds: new Set(),
    photoIds: new Set(), commentIds: new Set(), agendaIds: new Set(), avatarKey: null,
  };
  if (has(schema, 'posts', 'user_id')) {
    const rows = await all(database, 'SELECT id FROM posts WHERE user_id=?', [userId]);
    rows.forEach((row) => plan.postIds.add(row.id));
  }
  // A fanpage post can have a different author from the account that created
  // its link. Include it explicitly; deleting only the link would orphan it.
  if (has(schema, 'institution_page_posts', 'created_by') && has(schema, 'institution_page_posts', 'post_id')) {
    const rows = await all(database, 'SELECT post_id AS id FROM institution_page_posts WHERE created_by=?', [userId]);
    rows.forEach((row) => plan.postIds.add(row.id));
  }
  const hasApplications = has(schema, 'institution_applications', 'id') && has(schema, 'institution_applications', 'applicant_user_id');
  if (schema.tables.has('institution_applications') && !hasApplications) {
    throw new DeletionError(500, 'Skema pengajuan lembaga tidak lengkap; penghapusan dibatalkan.');
  }
  if (hasApplications) {
    const rows = has(schema, 'institution_applications', 'status')
      ? await all(database, 'SELECT id,status FROM institution_applications WHERE applicant_user_id=?', [userId])
      : await all(database, 'SELECT id FROM institution_applications WHERE applicant_user_id=?', [userId]);
    rows.forEach((row) => plan.applicationIds.add(row.id));
  }

  const partners = await associatedPartners(database, schema, userId);
  const approvedApplications = !hasApplications ? [] : has(schema, 'institution_applications', 'status')
    ? await all(database, "SELECT id FROM institution_applications WHERE applicant_user_id=? AND status='approved'", [userId])
    : await all(database, 'SELECT id FROM institution_applications WHERE applicant_user_id=?', [userId]);
  if (!cascadeInstitutions && (partners.length || approvedApplications.length)) {
    throw new DeletionError(409,
      'Lembaga disetujui terkait masih ada. Owner harus menghapus lembaga dan kontennya terlebih dahulu.',
      {
        code: 'INSTITUTIONS_REMAIN',
        details: {
          institutionIds: partners.map((row) => row.id),
          applicationIds: approvedApplications.map((row) => row.id),
        },
      });
  }

  if (cascadeInstitutions) {
    for (const row of partners) {
      plan.institutionIds.add(row.id);
      if (row.application_id) plan.applicationIds.add(row.application_id);
    }
    // Include partners reached through an application even if an older row did
    // not have a coordinator/manager link.
    for (const row of await partnersForApplications(database, schema, plan.applicationIds)) {
      plan.institutionIds.add(row.id);
      if (row.application_id) plan.applicationIds.add(row.application_id);
    }
    if (plan.institutionIds.size && has(schema, 'institution_page_posts', 'institution_id') && has(schema, 'institution_page_posts', 'post_id')) {
      const rows = await rowsForIds(database,
        'SELECT post_id AS id FROM institution_page_posts WHERE institution_id IN (__IDS__)', plan.institutionIds);
      rows.forEach((row) => plan.postIds.add(row.id));
    }
  }
  await collectCommentAndAgendaIds(database, schema, plan);
  await collectPhotoIds(database, schema, plan);

  const canDeleteObjects = Boolean(storage && typeof storage.delete === 'function');
  const localAvatar = typeof target.avatar_url === 'string' && target.avatar_url.startsWith('/api/avatars/');
  plan.avatarKey = profileTable === 'users' && (canDeleteObjects || localAvatar) ? `avatars/${userId}` : null;
  return plan;
}

export async function deleteAccount(database, {
  profileTable = 'users', userId, storage = null, cascadeInstitutions = true,
} = {}) {
  if (!PROFILE_TABLES.has(profileTable) || typeof userId !== 'string' || !userId || userId.length > 200) {
    throw new DeletionError(400, 'Akun yang akan dihapus tidak valid.');
  }
  enforceForeignKeys(database);
  const schema = await readSchema(database);
  if (!has(schema, profileTable, 'id')) throw new DeletionError(500, 'Skema akun tidak lengkap.');
  const target = await first(database, `SELECT * FROM ${quote(profileTable)} WHERE id=?`, [userId]);
  if (!target) throw new DeletionError(404, 'Akun tidak ditemukan.');
  const plan = await accountPlan(database, schema, userId, profileTable, target, { cascadeInstitutions, storage });
  return await executePlan(database, schema, plan, storage);
}

async function institutionPlan(database, schema, id, profileTable) {
  let partner = null;
  const partnerFields = has(schema, 'partner_institutions', 'application_id')
    ? 'id,application_id' : 'id,NULL AS application_id';
  if (has(schema, 'partner_institutions', 'id')) {
    partner = await first(database, `SELECT ${partnerFields} FROM partner_institutions WHERE id=?`, [id]);
  }
  if (!partner && has(schema, 'institution_pages', 'slug') && has(schema, 'institution_pages', 'institution_id')) {
    const page = await first(database, 'SELECT institution_id FROM institution_pages WHERE slug=?', [id]);
    if (page && has(schema, 'partner_institutions', 'id')) {
      partner = await first(database, `SELECT ${partnerFields} FROM partner_institutions WHERE id=?`, [page.institution_id]);
    }
  }
  if (!partner) throw new DeletionError(404, 'Lembaga atau fanpage tidak ditemukan.');
  const plan = {
    userId: null, profileTable, postIds: new Set(), institutionIds: new Set([partner.id]),
    applicationIds: new Set(partner.application_id ? [partner.application_id] : []),
    photoIds: new Set(), commentIds: new Set(), agendaIds: new Set(), avatarKey: null,
  };
  if (has(schema, 'institution_page_posts', 'institution_id') && has(schema, 'institution_page_posts', 'post_id')) {
    const rows = await all(database,
      'SELECT post_id AS id FROM institution_page_posts WHERE institution_id=?', [partner.id]);
    rows.forEach((row) => plan.postIds.add(row.id));
  }
  await collectCommentAndAgendaIds(database, schema, plan);
  await collectPhotoIds(database, schema, plan);
  return plan;
}

export async function deleteContent(database, {
  profileTable = 'users', entity, id, storage = null,
} = {}) {
  if (!PROFILE_TABLES.has(profileTable) || !CONTENT_ENTITIES.has(entity) || typeof id !== 'string' || !id || id.length > 200) {
    throw new DeletionError(400, 'Konten yang akan dihapus tidak valid.');
  }
  enforceForeignKeys(database);
  const schema = await readSchema(database);
  if (entity === 'institutions') {
    return await executePlan(database, schema, await institutionPlan(database, schema, id, profileTable), storage);
  }

  const table = entity === 'posts' ? 'posts' : entity === 'comments' ? 'comments' : entity === 'photos' ? 'photos' : 'agendas';
  const key = entity === 'posts' ? 'postIds' : entity === 'comments' ? 'commentIds' : entity === 'photos' ? 'photoIds' : 'agendaIds';
  if (!has(schema, table, 'id')) throw new DeletionError(404, 'Konten tidak ditemukan.');
  const row = await first(database, `SELECT id FROM ${quote(table)} WHERE id=?`, [id]);
  if (!row) throw new DeletionError(404, 'Konten tidak ditemukan.');
  const plan = {
    userId: null, profileTable, postIds: new Set(), institutionIds: new Set(), applicationIds: new Set(),
    photoIds: new Set(), commentIds: new Set(), agendaIds: new Set(), avatarKey: null,
  };
  plan[key].add(id);
  if (entity === 'posts') {
    await collectCommentAndAgendaIds(database, schema, plan);
    await collectPhotoIds(database, schema, plan);
  }
  return await executePlan(database, schema, plan, storage);
}

async function overviewRows(database, schema, table, wanted) {
  if (!has(schema, table, 'id')) return [];
  const columns = wanted.filter((column) => has(schema, table, column));
  if (!columns.includes('id')) columns.unshift('id');
  const order = has(schema, table, 'created') ? ' ORDER BY created DESC'
    : has(schema, table, 'date') ? ' ORDER BY date DESC' : '';
  return await all(database,
    `SELECT ${columns.map(quote).join(',')} FROM ${quote(table)}${order} LIMIT 200`);
}

export async function ownerOverview(database, { profileTable = 'users' } = {}) {
  if (!PROFILE_TABLES.has(profileTable)) throw new DeletionError(400, 'Tabel profil tidak valid.');
  const schema = await readSchema(database);
  const [userRows, postRows, commentRows, photoRows, institutionRows, agendaRows] = await Promise.all([
    overviewRows(database, schema, profileTable, ['id', 'name', 'username', 'email', 'role', 'is_owner', 'created']),
    overviewRows(database, schema, 'posts', ['id', 'user_id', 'author', 'type', 'title', 'status', 'created']),
    overviewRows(database, schema, 'comments', ['id', 'post_id', 'user_id', 'body', 'created']),
    overviewRows(database, schema, 'photos', ['id', 'post_id', 'mime', 'created']),
    overviewRows(database, schema, 'partner_institutions', ['id', 'application_id', 'name', 'status', 'coordinator_user_id', 'created']),
    overviewRows(database, schema, 'agendas', ['id', 'group_id', 'title', 'date', 'created_by', 'created']),
  ]);
  const ownerFlags = has(schema, 'user_owner_flags', 'user_id') && has(schema, 'user_owner_flags', 'is_owner')
    ? await all(database, 'SELECT user_id,is_owner FROM user_owner_flags') : [];
  const ownerFlagById = new Map(ownerFlags.map((row) => [row.user_id, row.is_owner]));
  const users = userRows.map((row) => {
    const profile = { ...row, is_owner: ownerFlagById.has(row.id) ? ownerFlagById.get(row.id) : row.is_owner };
    return {
      id: row.id, name: row.name || row.id, username: row.username || '', email: row.email || '',
      role: effectiveRole(profile), created: row.created || '',
    };
  });
  const userById = new Map(users.map((user) => [user.id, user]));
  const slugs = new Map();
  if (has(schema, 'institution_pages', 'institution_id') && has(schema, 'institution_pages', 'slug')) {
    const rows = await all(database, 'SELECT institution_id,slug FROM institution_pages');
    rows.forEach((row) => slugs.set(row.institution_id, row.slug));
  }
  return {
    users,
    posts: postRows.map((row) => ({
      id: row.id, authorId: row.user_id || null,
      author: row.author || userById.get(row.user_id)?.name || 'Pengguna',
      authorUsername: userById.get(row.user_id)?.username || '',
      type: row.type || '', title: row.title || row.id, status: row.status || '', created: row.created || '',
    })),
    comments: commentRows.map((row) => ({
      id: row.id, postId: row.post_id || '', text: row.body || '',
      author: userById.get(row.user_id)?.name || row.user_id || 'Pengguna',
      authorUsername: userById.get(row.user_id)?.username || '', created: row.created || '',
    })),
    photos: photoRows.map((row) => ({ id: row.id, postId: row.post_id || '', mime: row.mime || '', created: row.created || '' })),
    institutions: institutionRows.map((row) => ({
      id: row.id, applicationId: row.application_id || '', name: row.name || row.id,
      status: row.status || '', slug: slugs.get(row.id) || '', coordinatorUserId: row.coordinator_user_id || '',
      created: row.created || '',
    })),
    agendas: agendaRows.map((row) => ({
      id: row.id, groupId: row.group_id || '', title: row.title || row.id,
      date: row.date || '', createdBy: row.created_by || '', created: row.created || '',
    })),
  };
}
