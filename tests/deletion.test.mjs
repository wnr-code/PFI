import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../worker/index.js';
import { createApi } from '../server/api.mjs';
import { database } from '../server/database.mjs';
import { sqliteD1Adapter } from '../server/d1-adapter.mjs';
import { createGoogleSession } from '../worker/google-sessions.js';
import { deleteAccount, DeletionError, requireDeletionConfirmation } from '../worker/deletion.js';

const NOW = '2026-12-18T10:00:00.000Z';
const CSRF = 'a'.repeat(43);

async function d1Setup() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).filter(name => name.endsWith('.sql')).sort()) {
    db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
  }
  const falaq = sqliteD1Adapter(db);
  const objects = new Map();
  const r2falaq = {
    async delete(key) { objects.delete(key); },
    async put(key, value) { objects.set(key, value); },
    async get(key) { return objects.has(key) ? { body: new Blob([objects.get(key)]).stream() } : null; },
  };
  const env = { falaq, r2falaq };
  const sessions = new Map();
  async function auth(userId) {
    if (!sessions.has(userId)) {
      const token = await createGoogleSession(falaq, { userId, lifetimeSeconds: 3600, csrfToken: CSRF });
      sessions.set(userId, { token, csrf: CSRF });
    }
    return sessions.get(userId);
  }
  async function call(path, method = 'GET', userId = null, body = null, { csrf = true, official = true } = {}) {
    const session = userId ? await auth(userId) : null;
    const headers = {
      ...(official ? { 'X-PFI-Request': 'workspace' } : {}),
      ...(session && csrf ? { cookie: `pfi_google_session=${session.token}; pfi_google_csrf=${session.csrf}`, 'X-PFI-CSRF': session.csrf } : session ? { cookie: `pfi_google_session=${session.token}; pfi_google_csrf=${session.csrf}` } : {}),
      ...(body !== null ? { 'content-type': 'application/json' } : {}),
    };
    return worker.fetch(new Request(`https://pfi.test${path}`, {
      method, headers, body: body !== null ? JSON.stringify(body) : undefined,
    }), env, {});
  }
  return { db, falaq, objects, r2falaq, call, auth };
}

function addD1User(db, id, { owner = false, role = 'observer' } = {}) {
  db.prepare('INSERT INTO users(id,email,name,created,role) VALUES(?,?,?,?,?)').run(id, `${id}@example.test`, id, NOW, role);
  if (owner) db.prepare('INSERT INTO user_owner_flags(user_id,is_owner) VALUES(?,1)').run(id);
}

function addD1Post(db, id, userId) {
  db.prepare("INSERT INTO posts(id,user_id,author,type,title,body,created) VALUES(?,?,?,'diskusi',?,'Isi',?)")
    .run(id, userId, userId, `Post ${id}`, NOW);
}

function addD1Photo(db, id, postId, key) {
  db.prepare('INSERT INTO photos(id,post_id,mime,sha256,object_key,size_bytes) VALUES(?,?,?,?,?,?)')
    .run(id, postId, 'image/png', `hash-${id}`, key, 10);
}

function addD1Institution(db, { application = 'application', institution = 'institution', applicant = 'alice', status = 'approved' } = {}) {
  db.prepare(`INSERT INTO institution_applications
    (id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,status,created,updated)
    VALUES(?,?,?,'lainnya','Tasik','Representative','Leader','contact@example.test',?,?,?)`)
    .run(application, applicant, 'Lembaga Uji', status, NOW, NOW);
  db.prepare(`INSERT INTO partner_institutions
    (id,application_id,name,institution_type,region,official_contact,status,coordinator_user_id,created,updated)
    VALUES(?,?,?,'lainnya','Tasik','contact@example.test','active',?,?,?)`)
    .run(institution, application, 'Lembaga Uji', applicant, NOW, NOW);
  db.prepare("INSERT INTO institution_pages(institution_id,slug,display_name,created,updated) VALUES(?,?,?,?,?)")
    .run(institution, `lembaga-${institution}`, 'Lembaga Uji', NOW, NOW);
}

function addLegacyAccount(db, id, { owner = false } = {}) {
  db.prepare("INSERT INTO accounts(id,email,name,password,created,role,is_owner) VALUES(?,?,?,'',?,'observer',?)")
    .run(id, `${id}@example.test`, id, NOW, owner ? 1 : 0);
}

function addLegacyPost(db, id, userId) {
  db.prepare("INSERT INTO posts(id,user_id,author,type,title,body,created) VALUES(?,?,?,'diskusi',?,'Isi',?)")
    .run(id, userId, userId, `Post ${id}`, NOW);
}

function addLegacyInstitution(db, { application = 'legacy-application', institution = 'legacy-institution', applicant = 'legacy' } = {}) {
  db.prepare(`INSERT INTO institution_applications
    (id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,status,created,updated)
    VALUES(?,?,?,'lainnya','Tasik','Representative','Leader','contact@example.test','approved',?,?)`)
    .run(application, applicant, 'Lembaga Legacy', NOW, NOW);
  db.prepare(`INSERT INTO partner_institutions
    (id,application_id,name,institution_type,region,official_contact,status,coordinator_user_id,created,updated)
    VALUES(?,?,?,'lainnya','Tasik','contact@example.test','active',?,?,?)`)
    .run(institution, application, 'Lembaga Legacy', applicant, NOW, NOW);
  db.prepare("INSERT INTO institution_pages(institution_id,slug,display_name,created,updated) VALUES(?,?,?,?,?)")
    .run(institution, `legacy-${institution}`, 'Lembaga Legacy', NOW, NOW);
}

test('deletion confirmation is exact and cannot be replaced by a generic boolean', () => {
  assert.throws(() => requireDeletionConfirmation({}, 'HAPUS AKUN SAYA'), error => error instanceof DeletionError && error.status === 400);
  assert.throws(() => requireDeletionConfirmation({ confirmation: true }, 'HAPUS AKUN SAYA'), DeletionError);
  assert.doesNotThrow(() => requireDeletionConfirmation({ confirmation: 'HAPUS AKUN SAYA' }, 'HAPUS AKUN SAYA'));
});

test('D1 self-delete cascades approved institutions, other members content, R2 objects, and sessions', async () => {
  const { db, objects, call } = await d1Setup();
  try {
    addD1User(db, 'alice'); addD1User(db, 'bob');
    addD1Post(db, 'own-post', 'alice'); addD1Post(db, 'other-post', 'bob');
    addD1Photo(db, 'own-photo', 'own-post', 'posts/own-post/own-photo');
    addD1Photo(db, 'other-photo', 'other-post', 'posts/other-post/other-photo');
    objects.set('avatars/alice', new Uint8Array([1]));
    objects.set('posts/own-post/own-photo', new Uint8Array([2]));
    objects.set('posts/other-post/other-photo', new Uint8Array([3]));
    db.prepare("INSERT INTO comments(id,post_id,user_id,body,created) VALUES('alice-comment','other-post','alice','Halo',? ),('bob-comment','own-post','bob','Balasan',?)")
      .run(NOW, NOW);
    addD1Institution(db, { application: 'approved-app', institution: 'approved-institution', applicant: 'alice' });
    db.prepare("INSERT INTO institution_page_posts(post_id,institution_id,created_by,created) VALUES('other-post','approved-institution','bob',?)").run(NOW);

    const response = await call('/api/account', 'DELETE', 'alice', { confirmation: 'HAPUS AKUN SAYA' });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.ok, true);
    assert.equal(result.deletedInstitutions, 1);
    assert.equal(result.deletedPhotos, 2);
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='alice'").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='bob'").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id IN ('own-post','other-post')").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM photos").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM comments").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM partner_institutions").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM institution_applications").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM google_sessions WHERE user_id='alice'").get().n, 0);
    assert.equal(objects.size, 0);
    assert.match(response.headers.get('set-cookie') || '', /pfi_google_session=/);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('D1 reports incomplete R2 cleanup instead of claiming a fully clean deletion', async () => {
  const { db, objects, r2falaq, call } = await d1Setup();
  try {
    addD1User(db, 'alice'); addD1Post(db, 'own-post', 'alice');
    addD1Photo(db, 'own-photo', 'own-post', 'posts/own-post/own-photo');
    objects.set('posts/own-post/own-photo', new Uint8Array([1]));
    r2falaq.delete = async () => { throw new Error('R2 unavailable'); };
    const response = await call('/api/account', 'DELETE', 'alice', { confirmation: 'HAPUS AKUN SAYA' });
    assert.equal(response.status, 202);
    const result = await response.json();
    assert.equal(result.ok, false);
    assert.equal(result.databaseDeleted, true);
    assert.equal(result.cleanupRequired, true);
    assert.equal(result.storageCleanup.failed > 0, true);
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='alice'").get().n, 0);
    assert.match(response.headers.get('set-cookie') || '', /pfi_google_session=/);
  } finally { db.close(); }
});

test('D1 missing object storage aborts before any database row is deleted', async () => {
  const { db, r2falaq, call } = await d1Setup();
  try {
    addD1User(db, 'alice'); addD1Post(db, 'own-post', 'alice');
    addD1Photo(db, 'own-photo', 'own-post', 'posts/own-post/own-photo');
    r2falaq.delete = undefined;
    const response = await call('/api/account', 'DELETE', 'alice', { confirmation: 'HAPUS AKUN SAYA' });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, 'STORAGE_UNAVAILABLE');
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='alice'").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id='own-post'").get().n, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM photos').get().n, 1);
  } finally { db.close(); }
});

test('Owner deletion is individual, non-cascading, CSRF protected, and can delete an institution separately', async () => {
  const { db, objects, call } = await d1Setup();
  try {
    addD1User(db, 'owner', { owner: true, role: 'admin' });
    addD1User(db, 'target'); addD1User(db, 'approved');
    addD1Post(db, 'target-post', 'target');
    addD1Photo(db, 'target-photo', 'target-post', 'posts/target-post/target-photo');
    objects.set('posts/target-post/target-photo', new Uint8Array([4]));
    db.prepare(`INSERT INTO institution_applications
      (id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,status,created,updated)
      VALUES('pending-app','target','Pending','lainnya','Tasik','A','P','contact', 'pending',?,?)`).run(NOW, NOW);
    addD1Institution(db, { application: 'approved-app', institution: 'approved-institution', applicant: 'approved' });
    addD1Post(db, 'approved-post', 'approved');
    db.prepare("INSERT INTO institution_page_posts(post_id,institution_id,created_by,created) VALUES('approved-post','approved-institution','approved',?)").run(NOW);

    const forbidden = await call('/api/users/target', 'DELETE', 'target', { confirmation: 'HAPUS AKUN PENGGUNA' });
    assert.equal(forbidden.status, 403);
    const missingCsrf = await call('/api/users/target', 'DELETE', 'owner', { confirmation: 'HAPUS AKUN PENGGUNA' }, { csrf: false });
    assert.equal(missingCsrf.status, 403);
    const wrongConfirmation = await call('/api/users/target', 'DELETE', 'owner', { confirmation: 'HAPUS KONTEN' });
    assert.equal(wrongConfirmation.status, 400);
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='target'").get().n, 1);

    const guarded = await call('/api/users/approved', 'DELETE', 'owner', { confirmation: 'HAPUS AKUN PENGGUNA' });
    assert.equal(guarded.status, 409);
    assert.equal((await guarded.json()).code, 'INSTITUTIONS_REMAIN');
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='approved'").get().n, 1);

    const deleted = await call('/api/users/target', 'DELETE', 'owner', { confirmation: 'HAPUS AKUN PENGGUNA' });
    assert.equal(deleted.status, 200);
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='target'").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id='target-post'").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM institution_applications WHERE id='pending-app'").get().n, 0);
    assert.equal(objects.has('posts/target-post/target-photo'), false);
    assert.equal(db.prepare("SELECT count(*) AS n FROM partner_institutions WHERE id='approved-institution'").get().n, 1);

    const institution = await call('/api/content/institutions/approved-institution', 'DELETE', 'owner', { confirmation: 'HAPUS KONTEN' });
    assert.equal(institution.status, 200);
    assert.equal(db.prepare("SELECT count(*) AS n FROM partner_institutions").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM institution_applications WHERE id='approved-app'").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id='approved-post'").get().n, 0);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('Owner non-cascade guard rolls back if an approved application appears during the batch', async () => {
  const { db, call } = await d1Setup();
  try {
    addD1User(db, 'owner', { owner: true, role: 'admin' }); addD1User(db, 'target');
    addD1Post(db, 'target-post', 'target');
    db.exec(`CREATE TRIGGER late_approved_application BEFORE DELETE ON posts
      WHEN OLD.id='target-post' BEGIN
        INSERT INTO institution_applications
          (id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,status,created,updated)
          VALUES('late-app','target','Late','lainnya','Tasik','A','P','contact','approved','${NOW}','${NOW}');
      END;`);
    const response = await call('/api/users/target', 'DELETE', 'owner', { confirmation: 'HAPUS AKUN PENGGUNA' });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, 'INSTITUTIONS_REMAIN');
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE id='target'").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id='target-post'").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM institution_applications WHERE id='late-app'").get().n, 0);
  } finally { db.close(); }
});

test('legacy SQLite deletion handles restrictive relations and BLOBs atomically', async () => {
  const db = database(':memory:');
  try {
    addLegacyAccount(db, 'legacy'); addLegacyAccount(db, 'other');
    addLegacyPost(db, 'legacy-post', 'legacy'); addLegacyPost(db, 'other-post', 'other');
    db.prepare("INSERT INTO photos(id,post_id,mime,sha256,original) VALUES('legacy-photo','legacy-post','image/png','hash',?)").run(Buffer.from([1, 2, 3]));
    db.prepare("INSERT INTO comments(id,post_id,user_id,body,created) VALUES('legacy-comment','other-post','legacy','Halo',?),('other-comment','legacy-post','other','Balasan',?)").run(NOW, NOW);
    db.prepare("INSERT INTO calculations(id,user_id,result,created) VALUES('calc','legacy','{}',?)").run(NOW);
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('nusantara','legacy')").run();
    db.prepare("INSERT INTO group_coordinators(group_id,user_id) VALUES('nusantara','legacy')").run();
    db.prepare("INSERT INTO agendas(id,group_id,title,body,date,created_by,created) VALUES('agenda','nusantara','Agenda','Isi','2026-12-20','legacy',?)").run(NOW);
    db.prepare("INSERT INTO reviews(id,reviewer,entity,entity_id,decision,note,created) VALUES('review','legacy','posts','legacy-post','verified','Catatan',?)").run(NOW);
    db.prepare("INSERT INTO profile_avatars(user_id,mime,sha256,original,updated) VALUES('legacy','image/png','hash',?,?)").run(Buffer.from([4]), NOW);
    addLegacyInstitution(db);
    db.prepare("INSERT INTO institution_page_posts(post_id,institution_id,created_by,created) VALUES('other-post','legacy-institution','other',?)").run(NOW);

    await assert.rejects(
      deleteAccount(db, { profileTable: 'accounts', userId: 'legacy', cascadeInstitutions: false }),
      error => error instanceof DeletionError && error.status === 409 && error.code === 'INSTITUTIONS_REMAIN',
    );
    assert.equal(db.prepare("SELECT count(*) AS n FROM accounts WHERE id='legacy'").get().n, 1);
    const result = await deleteAccount(db, { profileTable: 'accounts', userId: 'legacy' });
    assert.equal(result.ok, true);
    assert.equal(result.deletedPhotos, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM accounts WHERE id='legacy'").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM accounts WHERE id='other'").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id IN ('legacy-post','other-post')").get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM photos').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM profile_avatars').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM calculations').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM agendas').get().n, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM partner_institutions').get().n, 0);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('legacy SQLite savepoint rolls back every related row when a restrictive reference fails', async () => {
  const db = database(':memory:');
  try {
    addLegacyAccount(db, 'legacy');
    addLegacyPost(db, 'legacy-post', 'legacy');
    db.prepare("INSERT INTO photos(id,post_id,mime,sha256,original) VALUES('legacy-photo','legacy-post','image/png','hash',?)").run(Buffer.from([1]));
    db.exec('CREATE TABLE unexpected_account_reference(account_id TEXT NOT NULL REFERENCES accounts(id))');
    db.prepare("INSERT INTO unexpected_account_reference(account_id) VALUES('legacy')").run();
    await assert.rejects(deleteAccount(db, { profileTable: 'accounts', userId: 'legacy' }), /FOREIGN KEY/i);
    assert.equal(db.prepare("SELECT count(*) AS n FROM accounts WHERE id='legacy'").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM posts WHERE id='legacy-post'").get().n, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM photos').get().n, 1);
  } finally { db.close(); }
});

test('legacy HTTP self-delete enforces session CSRF and clears cookies after permanent deletion', async () => {
  const db = database(':memory:');
  const app = express();
  app.use('/api', createApi(db));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    addLegacyAccount(db, 'legacy-self');
    const token = await createGoogleSession(sqliteD1Adapter(db), { userId: 'legacy-self', lifetimeSeconds: 3600, csrfToken: CSRF });
    const cookie = `pfi_google_session=${token}; pfi_google_csrf=${CSRF}`;
    const request = csrf => fetch(`${base}/api/account`, {
      method: 'DELETE',
      headers: { cookie, 'X-PFI-Request': 'workspace', 'content-type': 'application/json', ...(csrf ? { 'X-PFI-CSRF': CSRF } : {}) },
      body: JSON.stringify({ confirmation: 'HAPUS AKUN SAYA' }),
    });
    const rejected = await request(false);
    assert.equal(rejected.status, 403);
    assert.equal(db.prepare("SELECT count(*) AS n FROM accounts WHERE id='legacy-self'").get().n, 1);
    const deleted = await request(true);
    assert.equal(deleted.status, 200);
    assert.equal(db.prepare("SELECT count(*) AS n FROM accounts WHERE id='legacy-self'").get().n, 0);
    const cookies = typeof deleted.headers.getSetCookie === 'function' ? deleted.headers.getSetCookie() : [deleted.headers.get('set-cookie') || ''];
    assert.ok(cookies.some(value => value.startsWith('pfi_google_session=;') && /Max-Age=0/.test(value)));
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
});

test('D1 deletion never introspects protected Cloudflare internal tables', async () => {
  const {db,falaq,call}=await d1Setup();
  try {
    addD1User(db,'post-author');
    addD1User(db,'site-owner',{owner:true});
    db.prepare("INSERT INTO posts(id,user_id,author,type,title,body,city,details,group_id,status,created) VALUES('delete-me','post-author','Penulis','diskusi','Judul','Isi','Tasikmalaya','{}',NULL,'',?)").run(NOW);
    const original=falaq.prepare.bind(falaq);
    falaq.prepare=(sql)=>{
      if (/^PRAGMA table_info\("_cf_KV"\)/i.test(sql)) throw new Error('D1_ERROR: not authorized: SQLITE_AUTH');
      if (sql==="SELECT name FROM sqlite_master WHERE type='table'") {
        const statement=original(sql);
        return {all:async()=>({results:[...(await statement.all()).results,{name:'_cf_KV'},{name:'d1_migrations'}]})};
      }
      return original(sql);
    };
    const response=await call('/api/posts/delete-me','DELETE','site-owner',{confirmation:'HAPUS KIRIMAN'});
    assert.equal(response.status,200,await response.clone().text());
    assert.equal(db.prepare("SELECT id FROM posts WHERE id='delete-me'").get(),undefined);
    assert.equal(db.prepare("SELECT actor_id,action,outcome FROM post_management_audit WHERE post_id='delete-me'").get().actor_id,'site-owner');
  }finally{db.close();}
});
