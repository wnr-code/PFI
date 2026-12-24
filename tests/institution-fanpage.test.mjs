import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../worker/index.js';
import { createGoogleSession } from '../worker/google-sessions.js';
import { sqliteD1Adapter } from '../server/d1-adapter.mjs';
import {
  FanpageError, institutionPageSlug, normalizeInstitutionPage, parsePagePermissions,
} from '../worker/institution-fanpage.js';
import { effectiveRole } from '../worker/user-schema.js';

function grantOwner(db, userId) {
  db.prepare(`INSERT INTO user_owner_flags(user_id,is_owner) VALUES (?,1)
    ON CONFLICT(user_id) DO UPDATE SET is_owner=1`).run(userId);
}

async function setup() {
  const db = new DatabaseSync(':memory:');
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).filter((name) => name.endsWith('.sql')).sort()) {
    db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
  }
  const d1 = sqliteD1Adapter(db);
  const env = { falaq: d1, r2falaq: { async put() {}, async get() {} } };
  const sessions = new Map();
  async function session(user) {
    if (!sessions.has(user)) {
      if (!db.prepare('SELECT id FROM users WHERE id=?').get(user)) {
        db.prepare('INSERT INTO users (id,email,name,created) VALUES (?,?,?,?)').run(user, `${user}@example.test`, user, new Date().toISOString());
      }
      const csrfToken = 'a'.repeat(43);
      const token = await createGoogleSession(d1, { userId: user, lifetimeSeconds: 3600, csrfToken });
      sessions.set(user, { token, csrfToken });
    }
    const { token, csrfToken } = sessions.get(user);
    return { cookie: `pfi_google_session=${token}; pfi_google_csrf=${csrfToken}`, csrf: csrfToken };
  }
  async function call(path, method = 'GET', user = null, body = undefined) {
    const auth = user ? await session(user) : null;
    const headers = {
      ...(auth ? { cookie: auth.cookie, 'X-PFI-CSRF': auth.csrf, 'X-PFI-Request': 'workspace' } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    };
    return worker.fetch(new Request(`https://pfi.test${path}`, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
    }), env, {});
  }
  return { db, call };
}

async function makeApplication(call, db, applicant = 'applicant') {
  const response = await call('/api/institution-applications', 'POST', applicant, {
    institution: 'Pesantren Falak Uji', type: 'pesantren_madrasah', region: 'Tasikmalaya',
    representative: 'Ahmad', position: 'Pengasuh', contact: 'sekretariat@example.org',
    website: 'https://example.org', purpose: 'Kolaborasi rukyat',
  });
  assert.equal(response.status, 201, await response.clone().text());
  const application = db.prepare('SELECT * FROM institution_applications WHERE applicant_user_id=?').get(applicant);
  return application;
}

test('fanpage migration preserves accounts and grants owner through an additive flag', async () => {
  const { db, call } = await setup();
  try {
    db.prepare("INSERT INTO users(id,email,name,role,created) VALUES ('existing','existing@example.test','Existing','admin','2026-01-01')").run();
    db.prepare("INSERT INTO users(id,email,name,role,created) VALUES ('owner','owner@example.test','Owner','admin','2026-01-01')").run();
    grantOwner(db, 'owner');
    assert.equal(db.prepare("SELECT role FROM users WHERE id='existing'").get().role, 'admin');
    assert.equal(db.prepare("SELECT role FROM users WHERE id='owner'").get().role, 'admin');
    assert.equal(effectiveRole({ role: 'admin', is_owner: 1 }), 'owner');
    await call('/api/session', 'GET', 'owner');
    const publicProfile = await call('/api/users/owner');
    assert.equal(publicProfile.status, 200, await publicProfile.clone().text());
    assert.equal((await publicProfile.json()).role, 'owner');
    assert.throws(() => db.prepare("INSERT INTO users(id,email,name,role,created) VALUES ('invalid','invalid@example.test','Invalid','owner','2026-01-01')").run(), /CHECK constraint/);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('migration preserves existing profiles, posts, institution relations, and foreign keys', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys=ON');
    const files = (await readdir(new URL('../migrations/', import.meta.url)))
      .filter((name) => name.endsWith('.sql') && name < '0012_').sort();
    for (const file of files) db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
    db.prepare("INSERT INTO users(id,email,name,role,created) VALUES ('old','old@example.test','Old Admin','admin','2026-01-01')").run();
    db.prepare("INSERT INTO posts(id,user_id,author,type,title,body,created) VALUES ('old-post','old','Old Admin','diskusi','Judul','Isi','2026-01-01')").run();
    db.prepare("INSERT INTO likes(post_id,user_id) VALUES ('old-post','old')").run();
    db.prepare("INSERT INTO institution_applications(id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,status,created,updated) VALUES ('app-old','old','Lembaga Lama','lainnya','Tasik','A','P','old@example.test','approved','2026-01-01','2026-01-01')").run();
    db.prepare("INSERT INTO partner_institutions(id,application_id,name,institution_type,region,official_contact,created,updated) VALUES ('partner-old','app-old','Lembaga Lama','lainnya','Tasik','old@example.test','2026-01-01','2026-01-01')").run();
    db.exec(await readFile(new URL('../migrations/0012_institution_fanpages.sql', import.meta.url), 'utf8'));
    db.exec(await readFile(new URL('../migrations/0013_owner_permissions.sql', import.meta.url), 'utf8'));
    assert.equal(db.prepare("SELECT role FROM users WHERE id='old'").get().role, 'admin');
    assert.equal(db.prepare("SELECT user_id FROM posts WHERE id='old-post'").get().user_id, 'old');
    assert.equal(db.prepare("SELECT user_id FROM likes WHERE post_id='old-post'").get().user_id, 'old');
    assert.equal(db.prepare("SELECT institution_id FROM institution_pages WHERE institution_id='partner-old'").get().institution_id, 'partner-old');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    db.prepare("INSERT INTO users(id,email,name,role,created) VALUES ('new-owner','owner@example.test','Owner','admin','2026-01-01')").run();
    grantOwner(db, 'new-owner');
    assert.equal(db.prepare("SELECT role FROM users WHERE id='new-owner'").get().role, 'admin');
    assert.equal(effectiveRole({ role: 'admin', is_owner: 1 }), 'owner');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('additive migrations tolerate role indexes and pre-existing fanpage objects', async () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys=ON');
    const files = (await readdir(new URL('../migrations/', import.meta.url)))
      .filter((name) => name.endsWith('.sql') && name < '0012_').sort();
    for (const file of files) db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
    db.prepare("INSERT INTO users(id,email,name,role,created) VALUES ('drift','drift@example.test','Drift Admin','admin','2026-01-01')").run();
    // The old 0012 RENAME/DROP sequence fails when an index still references
    // role. The additive migration must leave this operator-created index alone.
    db.exec('CREATE INDEX users_role_drift_idx ON users(role)');
    const fanpages = await readFile(new URL('../migrations/0012_institution_fanpages.sql', import.meta.url), 'utf8');
    const ownerFlags = await readFile(new URL('../migrations/0013_owner_permissions.sql', import.meta.url), 'utf8');
    db.exec(fanpages);
    db.exec(ownerFlags);
    // Rehearse a partially applied/retrying migration without overwriting rows.
    db.exec(fanpages);
    db.exec(ownerFlags);
    assert.equal(db.prepare("SELECT role FROM users WHERE id='drift'").get().role, 'admin');
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='users_role_drift_idx'").get());
    grantOwner(db, 'drift');
    assert.equal(effectiveRole({ role: 'admin', is_owner: 1 }), 'owner');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('owner approval creates a fanpage and appoints the applicant without granting Superuser access', async () => {
  const { db, call } = await setup();
  try {
    for (const user of ['owner', 'member', 'applicant']) await call('/api/session', 'GET', user);
    grantOwner(db, 'owner');
    const application = await makeApplication(call, db);
    assert.equal(application.status, 'pending');
    const review = await call(`/api/institution-applications/${application.id}/review`, 'POST', 'owner', { decision: 'approved', note: 'Identitas dan perwakilan telah diperiksa.' });
    assert.equal(review.status, 200, await review.clone().text());
    const partner = db.prepare('SELECT * FROM partner_institutions WHERE application_id=?').get(application.id);
    assert.ok(partner);
    assert.equal(partner.coordinator_user_id, 'applicant');
    const applicantManager = db.prepare('SELECT * FROM institution_page_managers WHERE institution_id=? AND user_id=?').get(partner.id, 'applicant');
    assert.ok(applicantManager);
    assert.deepEqual(JSON.parse(applicantManager.permissions), ['profile', 'posts', 'comments']);
    assert.equal(db.prepare("SELECT role FROM users WHERE id='applicant'").get().role, 'observer');
    assert.equal(db.prepare("SELECT is_owner FROM user_owner_flags WHERE user_id='applicant'").get(), undefined);
    const page = db.prepare('SELECT * FROM institution_pages WHERE institution_id=?').get(partner.id);
    assert.ok(page);
    assert.equal((await call('/api/institution-pages/publishable')).status,401);
    assert.deepEqual((await (await call('/api/institution-pages/publishable','GET','member')).json()).pages,[]);
    assert.deepEqual((await (await call('/api/institution-pages/publishable','GET','applicant')).json()).pages.map(item=>item.slug),[page.slug]);
    assert.deepEqual((await (await call('/api/institution-pages/publishable','GET','owner')).json()).pages.map(item=>item.slug),[page.slug]);
    assert.equal((await call(`/api/institution-pages/${page.slug}/managers/applicant`,'PUT','owner',{permissions:['profile']})).status,200);
    assert.deepEqual((await (await call('/api/institution-pages/publishable','GET','applicant')).json()).pages,[]);
    assert.equal((await call(`/api/institution-pages/${page.slug}/managers/applicant`,'PUT','owner',{permissions:['profile','posts','comments']})).status,200);

    const applicantManage = await call(`/api/institution-pages/${page.slug}/manage`, 'GET', 'applicant');
    assert.equal(applicantManage.status, 200, await applicantManage.clone().text());
    const manageBody = await applicantManage.json();
    assert.equal(manageBody.owner, false);
    assert.deepEqual(manageBody.permissions, ['profile', 'posts', 'comments']);
    assert.equal(Object.hasOwn(manageBody, 'managers'), false);
    assert.equal((await call('/api/institution-owner', 'GET', 'applicant')).status, 403);
    assert.equal((await call(`/api/institution-pages/${page.slug}/managers/member`, 'PUT', 'applicant', { permissions: ['posts'] })).status, 403);

    const directory = await call('/api/institution-pages');
    assert.equal(directory.status, 200);
    assert.ok((await directory.json()).pages.some((item) => item.slug === page.slug));
    const created = await call(`/api/institution-pages/${page.slug}/posts`, 'POST', 'applicant', {
      title: 'Panduan rukyat resmi', body: 'Informasi resmi dari lembaga mitra.', city: 'Tasikmalaya', type: 'panduan', category:'ilmu-falak',
    });
    assert.equal(created.status, 201, await created.clone().text());
    const post = await created.json();
    assert.equal(post.category,'ilmu-falak');
    assert.equal(post.authorId,'applicant');
    const feed=(await (await call('/api/posts')).json()).find(item=>item.id===post.id);
    assert.equal(feed.institution.name, 'Pesantren Falak Uji');
    assert.equal(feed.authorId,'applicant');
    const publicDetail = await call(`/api/institution-pages/${page.slug}`);
    assert.equal(publicDetail.status, 200);
    const publicBody = await publicDetail.json();
    assert.equal(publicBody.page.slug, page.slug);
    assert.equal(publicBody.posts[0].id, post.id);

    const notice = { title:'Pengumuman kajian falak', body:'Diskusi terbuka bersama lembaga', city:'Tasikmalaya', type:'diskusi', publicationKind:'pengumuman', category:'ilmu-falak' };
    assert.equal((await call(`/api/institution-pages/${page.slug}/posts`, 'POST', 'member', notice)).status, 403);
    assert.equal((await call('/api/posts', 'POST', 'member', notice)).status, 400);
    assert.equal((await call(`/api/institution-pages/${page.slug}/posts`, 'POST', 'applicant', {...notice, category:''})).status, 400);
    const announcement = await call(`/api/institution-pages/${page.slug}/posts`, 'POST', 'applicant', notice);
    assert.equal(announcement.status, 201, await announcement.clone().text());
    const announced = await announcement.json();
    assert.equal(announced.publicationKind, 'pengumuman');
    assert.equal(announced.category, 'ilmu-falak');
    assert.equal((await call(`/api/posts/${announced.id}`, 'PUT', 'applicant', {title:'Ubah pengumuman',body:'Isi perubahan',category:'ilmu-falak'})).status,409);
    assert.equal((await call(`/api/posts/${announced.id}`, 'DELETE', 'owner', {confirmation:'HAPUS KIRIMAN',reason:'Alasan penutupan konten'})).status,409);
    const notifications = await (await call('/api/notifications', 'GET', 'member')).json();
    assert.ok(notifications.some(item => item.kind === 'institution' && item.path === `lembaga/${page.slug}/${announced.id}`));
    assert.equal((await (await call(`/api/posts/${announced.id}`)).json()).publicationKind, 'pengumuman');
    const edited = await call(`/api/institution-pages/${page.slug}/posts/${announced.id}`, 'PUT', 'applicant', { body:'Keterangan diperbarui' });
    assert.equal(edited.status, 200, await edited.clone().text());
    assert.equal((await edited.json()).publicationKind, 'pengumuman');

    const liked = await call(`/api/posts/${post.id}/like`, 'POST', 'member', { liked: true });
    assert.equal(liked.status, 200, await liked.clone().text());
    assert.equal((await liked.json()).liked, true);
    const commented = await call(`/api/posts/${post.id}/comments`, 'POST', 'member', { text: 'Terima kasih, informasi ini membantu.' });
    assert.equal(commented.status, 201, await commented.clone().text());
    assert.equal((await commented.json()).commentCount, 1);
    const guestDetail = await call(`/api/posts/${post.id}`);
    assert.equal(guestDetail.status, 200);
    assert.equal((await guestDetail.json()).comments[0].text, 'Terima kasih, informasi ini membantu.');
  } finally { db.close(); }
});

test('coordinator migration backfills approved applicants and preserves explicit page permissions', async () => {
  const { db, call } = await setup();
  try {
    for (const user of ['applicant', 'other']) await call('/api/session', 'GET', user);
    const rows = [
      { user: 'applicant', application: 'app-applicant', partner: 'partner-applicant' },
      { user: 'other', application: 'app-other', partner: 'partner-other' },
    ];
    for (const row of rows) {
      db.prepare(`INSERT INTO institution_applications
        (id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,status,created,updated)
        VALUES (?,?,?,?,?,?,?,?,'approved',?,?)`)
        .run(row.application, row.user, `${row.user} Lembaga`, 'lainnya', 'Tasik', 'Perwakilan', 'Koordinator', `${row.user}@example.org`, '2026-01-01', '2026-01-01');
      db.prepare(`INSERT INTO partner_institutions
        (id,application_id,name,institution_type,region,official_contact,created,updated)
        VALUES (?,?,?,?,?,?,?,?)`)
        .run(row.partner, row.application, `${row.user} Lembaga`, 'lainnya', 'Tasik', `${row.user}@example.org`, '2026-01-01', '2026-01-01');
    }
    db.prepare(`INSERT INTO institution_page_managers
      (institution_id,user_id,permissions,created,updated) VALUES (?,?,?,?,?)`)
      .run('partner-applicant', 'applicant', '["posts"]', '2026-01-01', '2026-01-01');

    const migration = await readFile(new URL('../migrations/0014_institution_coordinators.sql', import.meta.url), 'utf8');
    db.exec(migration);
    db.exec(migration);

    for (const row of rows) {
      assert.equal(db.prepare('SELECT coordinator_user_id FROM partner_institutions WHERE id=?').get(row.partner).coordinator_user_id, row.user);
      assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(row.user).role, 'observer');
      assert.equal(db.prepare('SELECT is_owner FROM user_owner_flags WHERE user_id=?').get(row.user), undefined);
    }
    assert.equal(db.prepare("SELECT permissions FROM institution_page_managers WHERE institution_id='partner-applicant' AND user_id='applicant'").get().permissions, '["posts"]');
    assert.deepEqual(JSON.parse(db.prepare("SELECT permissions FROM institution_page_managers WHERE institution_id='partner-other' AND user_id='other'").get().permissions), ['profile', 'posts', 'comments']);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM institution_page_managers').get().count, 2);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});

test('page admin has only assigned content permission and cannot access owner functions', async () => {
  const { db, call } = await setup();
  try {
    for (const user of ['owner', 'member', 'admin', 'applicant']) await call('/api/session', 'GET', user);
    grantOwner(db, 'owner');
    db.prepare("UPDATE users SET role='admin' WHERE id='admin'").run();
    const application = await makeApplication(call, db);
    await call(`/api/institution-applications/${application.id}/review`, 'POST', 'owner', { decision: 'approved', note: 'Dokumen lembaga telah lengkap.' });
    const partner = db.prepare('SELECT * FROM partner_institutions WHERE application_id=?').get(application.id);
    const slug = db.prepare('SELECT slug FROM institution_pages WHERE institution_id=?').get(partner.id).slug;
    const assigned = await call(`/api/institution-pages/${slug}/managers/member`, 'PUT', 'owner', { permissions: ['posts'] });
    assert.equal(assigned.status, 200, await assigned.clone().text());

    const manage = await call(`/api/institution-pages/${slug}/manage`, 'GET', 'member');
    assert.equal(manage.status, 200, await manage.clone().text());
    const manageBody = await manage.json();
    assert.equal(manageBody.owner, false);
    assert.deepEqual(manageBody.permissions, ['posts']);
    assert.equal(Object.hasOwn(manageBody, 'managers'), false);
    assert.equal(Object.hasOwn(manageBody, 'accounts'), false);
    assert.equal((await call(`/api/institution-pages/${slug}`, 'PUT', 'member', { displayName: 'Ubah tanpa izin' })).status, 403);
    assert.equal((await call(`/api/institution-owner`, 'GET', 'member')).status, 403);
    assert.equal((await call(`/api/institution-pages/${slug}/manage`, 'GET', 'admin')).status, 403);
    assert.equal((await call(`/api/institution-pages/${slug}/managers/admin`, 'DELETE', 'member')).status, 403);
    const created = await call(`/api/institution-pages/${slug}/posts`, 'POST', 'member', { title: 'Konten oleh page admin', body: 'Diterbitkan sesuai permission.', city: 'Tasik', type: 'diskusi' });
    assert.equal(created.status, 201, await created.clone().text());
    const createdPost = await created.json();
    const comment = await call(`/api/posts/${createdPost.id}/comments`, 'POST', 'applicant', { text: 'Komentar yang perlu dimoderasi.' });
    assert.equal(comment.status, 201, await comment.clone().text());
    const commentId = (await comment.json()).comments.at(-1).id;
    assert.equal((await call(`/api/institution-pages/${slug}/comments/${commentId}`, 'DELETE', 'member')).status, 403);
    assert.equal((await call(`/api/institution-pages/${slug}/managers/member`, 'PUT', 'owner', { permissions: ['posts', 'comments'] })).status, 200);
    assert.equal((await call(`/api/institution-pages/${slug}/comments/${commentId}`, 'DELETE', 'member')).status, 200);
  } finally { db.close(); }
});

test('fanpage post pagination uses a stable cursor', async () => {
  const { db, call } = await setup();
  try {
    for (const user of ['owner', 'applicant']) await call('/api/session', 'GET', user);
    grantOwner(db, 'owner');
    const application = await makeApplication(call, db);
    await call(`/api/institution-applications/${application.id}/review`, 'POST', 'owner', { decision: 'approved', note: 'Pengajuan disetujui setelah pemeriksaan.' });
    const partner = db.prepare('SELECT * FROM partner_institutions WHERE application_id=?').get(application.id);
    const slug = db.prepare('SELECT slug FROM institution_pages WHERE institution_id=?').get(partner.id).slug;
    for (let index = 1; index <= 3; index += 1) {
      const response = await call(`/api/institution-pages/${slug}/posts`, 'POST', 'owner', { title: `Post ${index}`, body: `Isi postingan ${index}`, city: 'Tasik', type: 'diskusi' });
      assert.equal(response.status, 201);
      // Distinct timestamps make the cursor ordering deterministic in SQLite.
      db.prepare('UPDATE posts SET created=? WHERE id=(SELECT post_id FROM institution_page_posts fp JOIN posts p ON p.id=fp.post_id WHERE fp.institution_id=? AND p.title=?)').run(`2026-12-18T10:0${index}:00.000Z`, partner.id, `Post ${index}`);
    }
    const first = await call(`/api/institution-pages/${slug}?limit=1`);
    const firstBody = await first.json();
    assert.equal(firstBody.posts.length, 1);
    assert.ok(firstBody.nextCursor);
    const second = await call(`/api/institution-pages/${slug}?limit=1&before=${encodeURIComponent(firstBody.nextCursor)}`);
    const secondBody = await second.json();
    assert.equal(secondBody.posts.length, 1);
    assert.notEqual(secondBody.posts[0].id, firstBody.posts[0].id);
  } finally { db.close(); }
});

test('fanpage input validation rejects unsafe URLs and invalid permissions', () => {
  assert.equal(institutionPageSlug('Pesantren Falak', 'abc-123'), 'pesantren-falak-abc-123');
  assert.throws(() => normalizeInstitutionPage({ displayName: 'Lembaga', slug: 'bad slug' }), FanpageError);
  assert.throws(() => normalizeInstitutionPage({ displayName: 'Lembaga', slug: 'valid-slug', avatarUrl: 'http://insecure.example.test/a.jpg' }), FanpageError);
  assert.deepEqual(parsePagePermissions(['posts', 'posts', 'unknown']), ['posts']);
  assert.throws(() => parsePagePermissions([], { strict: true }), FanpageError);
});
