import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { database } from '../server/database.mjs';
import { createApi } from '../server/api.mjs';
import { sqliteD1Adapter } from '../server/d1-adapter.mjs';
import { createGoogleSession } from '../worker/google-sessions.js';

async function setup() {
  const db = database(':memory:');
  const app = express();
  app.use('/api', createApi(db));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const sessions = new Map();
  async function session(user) {
    if (!sessions.has(user)) {
      const csrf = 'b'.repeat(43);
      const token = await createGoogleSession(sqliteD1Adapter(db), { userId: user, lifetimeSeconds: 3600, csrfToken: csrf });
      sessions.set(user, { token, csrf });
    }
    return sessions.get(user);
  }
  async function call(path, method = 'GET', user = null, body) {
    const auth = user ? await session(user) : null;
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: {
        ...(auth ? { cookie: `pfi_google_session=${auth.token}; pfi_google_csrf=${auth.csrf}`, 'X-PFI-CSRF': auth.csrf, 'X-PFI-Request': 'workspace' } : {}),
        ...(!['GET', 'HEAD', 'OPTIONS'].includes(method) ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return response;
  }
  return { db, call, close: async () => { await new Promise((resolve) => server.close(resolve)); db.close(); } };
}

async function account(db, id, role = 'observer') {
  db.prepare("INSERT INTO accounts(id,email,name,password,role,created) VALUES (?,?,?,'',?,?)").run(id, `${id}@example.test`, id, role, new Date().toISOString());
}

test('legacy fanpage routes preserve public interactions and owner-only administration', async () => {
  const context = await setup();
  const { db, call, close } = context;
  try {
    for (const [id, role] of [['owner', 'admin'], ['member', 'observer'], ['applicant', 'observer']]) await account(db, id, role);
    db.prepare("UPDATE accounts SET is_owner=1 WHERE id='owner'").run();
    const ownerSession = await call('/session', 'GET', 'owner');
    assert.equal((await ownerSession.json()).account.role, 'owner');
    const applicationResponse = await call('/institution-applications', 'POST', 'applicant', {
      institution: 'Lembaga Lokal', type: 'observatorium_komunitas', region: 'Tasikmalaya',
      representative: 'Ahmad', position: 'Koordinator', contact: 'lokal@example.org', website: '', purpose: '',
    });
    assert.equal(applicationResponse.status, 201, await applicationResponse.clone().text());
    const application = db.prepare("SELECT * FROM institution_applications WHERE applicant_user_id='applicant'").get();
    const review = await call(`/institution-applications/${application.id}/review`, 'POST', 'owner', { decision: 'approved', note: 'Data lembaga lokal sudah lengkap.' });
    assert.equal(review.status, 200, await review.clone().text());
    const partner = db.prepare("SELECT * FROM partner_institutions WHERE application_id=?").get(application.id);
    assert.equal(partner.coordinator_user_id, 'applicant');
    const applicantManager = db.prepare('SELECT * FROM institution_page_managers WHERE institution_id=? AND user_id=?').get(partner.id, 'applicant');
    assert.ok(applicantManager);
    assert.deepEqual(JSON.parse(applicantManager.permissions), ['profile', 'posts', 'comments']);
    assert.equal(db.prepare("SELECT role FROM accounts WHERE id='applicant'").get().role, 'observer');
    assert.equal(db.prepare("SELECT is_owner FROM accounts WHERE id='applicant'").get().is_owner, 0);
    const slug = db.prepare('SELECT slug FROM institution_pages WHERE institution_id=?').get(partner.id).slug;
    const applicantManage = await call(`/institution-pages/${slug}/manage`, 'GET', 'applicant');
    assert.equal(applicantManage.status, 200, await applicantManage.clone().text());
    const manageBody = await applicantManage.json();
    assert.equal(manageBody.owner, false);
    assert.deepEqual(manageBody.permissions, ['profile', 'posts', 'comments']);
    assert.equal(Object.hasOwn(manageBody, 'managers'), false);
    assert.equal((await call('/institution-owner', 'GET', 'applicant')).status, 403);
    assert.equal((await call(`/institution-pages/${slug}/managers/member`, 'PUT', 'applicant', { permissions: ['posts'] })).status, 403);
    assert.equal((await call(`/institution-pages/${slug}/manage`, 'GET', 'member')).status, 403);
    const created = await call(`/institution-pages/${slug}/posts`, 'POST', 'applicant', { title: 'Pengumuman resmi', body: 'Isi pengumuman lembaga.', city: 'Tasik', type: 'diskusi' });
    assert.equal(created.status, 201, await created.clone().text());
    const post = await created.json();
    const guest = await call(`/institution-pages/${slug}`);
    assert.equal(guest.status, 200);
    assert.equal((await guest.json()).posts[0].id, post.id);
    const liked = await call(`/posts/${post.id}/like`, 'POST', 'member', { liked: true });
    assert.equal(liked.status, 200, await liked.clone().text());
    const commented = await call(`/posts/${post.id}/comments`, 'POST', 'member', { text: 'Komentar anggota tanpa approval.' });
    assert.equal(commented.status, 201, await commented.clone().text());
    const fanpageComment = db.prepare('SELECT id FROM comments WHERE post_id=?').get(post.id);
    assert.ok(fanpageComment);
    assert.equal((await call(`/institution-pages/${slug}/managers/member`, 'PUT', 'owner', { permissions: ['posts'] })).status, 200);
    assert.equal((await call(`/institution-pages/${slug}/comments/${fanpageComment.id}`, 'DELETE', 'member')).status, 403);
    assert.equal((await call(`/institution-pages/${slug}/managers/member`, 'PUT', 'owner', { permissions: ['posts', 'comments'] })).status, 200);
    assert.equal((await call(`/institution-pages/${slug}/comments`, 'GET', 'member')).status, 200);
    const moderatedDelete = await call(`/institution-pages/${slug}/comments/${fanpageComment.id}`, 'DELETE', 'member');
    assert.equal(moderatedDelete.status, 200, await moderatedDelete.clone().text());
    assert.equal(db.prepare('SELECT id FROM comments WHERE id=?').get(fanpageComment.id), undefined);
    assert.equal((await call(`/institution-pages/${slug}`, 'PUT', 'member', { displayName: 'Tidak diizinkan' })).status, 403);
    assert.equal((await call('/institution-owner', 'GET', 'member')).status, 403);
    assert.equal((await call(`/institution-pages/${slug}/posts`, 'POST', 'member', { title: 'Konten page admin', body: 'Sesuai permission.', city: 'Tasik', type: 'diskusi' })).status, 201);
  } finally { await close(); }
});

test('populated legacy accounts are upgraded additively without losing identity', () => {
  const directory = mkdtempSync(join(tmpdir(), 'pfi-legacy-fanpage-'));
  const path = join(directory, 'legacy.sqlite');
  let db;
  try {
    const legacy = new DatabaseSync(path);
    legacy.exec(`PRAGMA foreign_keys=ON;
      CREATE TABLE accounts(
        id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,
        password TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'observer',created TEXT NOT NULL
      );
      INSERT INTO accounts VALUES('legacy','legacy@example.test','Legacy User','hash','admin','2026-01-01');`);
    legacy.close();
    db = database(path);
    const account = db.prepare('SELECT * FROM accounts WHERE id=?').get('legacy');
    assert.equal(account.email, 'legacy@example.test');
    assert.equal(account.name, 'Legacy User');
    assert.equal(account.role, 'admin');
    assert.equal(account.username, '');
    assert.equal(account.org, '');
    db.prepare("UPDATE accounts SET role='owner' WHERE id='legacy'").run();
    assert.equal(db.prepare('SELECT role FROM accounts WHERE id=?').get('legacy').role, 'owner');
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='institution_pages'").get());
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally {
    db?.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
