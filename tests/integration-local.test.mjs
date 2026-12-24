import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../worker/index.js';
import { createGoogleSession } from '../worker/google-sessions.js';
import { legacyPostView, legacyPostViews } from '../server/post-security.mjs';

// Executes real SQL and migrations in memory. Google sessions are isolated
// test doubles; no external identity service is contacted.
async function setup({ initialSchemaOnly = false } = {}) {
  const db = new DatabaseSync(':memory:');
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).filter(f => f.endsWith('.sql') && (!initialSchemaOnly || f === '0001_initial.sql')).sort()) db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
  const d1 = { prepare(sql) {
    const statement = db.prepare(sql); let args = [];
    return { bind(...v) { args = v; return this; }, async all() { return { results: statement.all(...args) }; }, async first() { return statement.get(...args) || null; }, async run() { const result = statement.run(...args); return { success: true, meta: { changes: Number(result.changes) } }; } };
  }, async batch(statements) { const results = []; for (const statement of statements) { try { results.push(await statement.all()); } catch (e) { if (!/does not return data/i.test(e.message)) throw e; results.push(await statement.run()); } } return results; } };
  const objects = new Map();
  const r2 = { async put(key, value) { objects.set(key, value); }, async get(key) { const bytes = objects.get(key); return bytes ? { body: new Blob([bytes]).stream() } : null; }, async delete(key) { objects.delete(key); } };
  const env = { falaq: d1, r2falaq: r2 };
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
    return {
      cookie: `pfi_google_session=${token}; pfi_google_csrf=${csrfToken}`,
      csrf: csrfToken,
    };
  }
  async function call(path, method = 'GET', user = null, body = undefined) {
    const auth = user ? await session(user) : null;
    const headers = {
      ...(auth ? { cookie: auth.cookie, 'X-PFI-CSRF': auth.csrf, 'X-PFI-Request': 'workspace' } : {}),
      ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
    };
    return worker.fetch(new Request(`https://pfi.test${path}`, {
      method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    }), env, {});
  }
  return { db, env, objects, call, session };
}

test('local SQL integration: coordinator transfer checks membership and private photos stay private', async () => {
  const { db, call, objects } = await setup();
  try {
    for (const user of ['alice', 'bob', 'eve']) assert.equal((await call('/api/session', 'GET', user)).status, 200);
    db.exec("INSERT INTO groups (id,name) VALUES ('g1','Grup Uji'); INSERT INTO memberships (group_id,user_id) VALUES ('g1','alice'),('g1','bob');");
    assert.equal((await call('/api/groups/g1/coordinator', 'POST', 'alice', {})).status, 200);
    assert.equal((await call('/api/groups/g1/coordinator', 'POST', 'bob', {})).status, 409);
    assert.equal((await call('/api/groups/g1/coordinator', 'PUT', 'eve', { userId: 'bob' })).status, 403);
    assert.equal((await call('/api/groups/g1/coordinator', 'PUT', 'alice', { userId: 'eve' })).status, 403);
    assert.equal((await call('/api/groups/g1/coordinator', 'PUT', 'alice', { userId: 'bob' })).status, 200);
    assert.equal((await call('/api/groups/g1/coordinator', 'PUT', 'alice', { userId: 'bob' })).status, 403);
    assert.equal(db.prepare("SELECT user_id FROM group_coordinators WHERE group_id='g1'").get().user_id, 'bob');
    const payload = { type: 'rukyat', title: 'Pengamatan', body: 'Uji lapangan', city: 'Tasik', details: { latitude: -7.4, longitude: 108.1, elevation: 700, observedAt: '2026-11-19T18:00:00+07:00', timeZone: 'WIB', instrument: 'Teleskop', weather: 'Cerah', visibility: 'Tidak terlihat' } };
    const post = await call('/api/posts', 'POST', 'alice', payload); assert.equal(post.status, 201);
    const { id } = await post.json();
    const ownerDetail = await call(`/api/posts/${id}`, 'GET', 'alice');
    assert.equal(ownerDetail.status, 200);
    assert.equal((await ownerDetail.json()).id, id);
    assert.equal((await call(`/api/posts/${id}`)).status, 404);
    assert.equal((await call(`/api/posts/${id}`, 'GET', 'bob')).status, 404);
    const form = new FormData(); form.append('photo', new Blob([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1])], { type: 'image/png' }), 'test.png');
    const upload = await call(`/api/posts/${id}/photo`, 'POST', 'alice', form); assert.equal(upload.status, 201);
    const photo = await upload.json(); assert.equal(objects.size, 1);
    assert.equal((await call(photo.photo)).status, 401);
    assert.equal((await call(photo.photo, 'GET', 'alice')).status, 200);
    const map = await call('/api/rukyat-map'); assert.deepEqual(await map.json(), []);
  } finally { db.close(); }
});

test('legacy post metadata is not serialized into public API responses', async () => {
  const { db, call } = await setup();
  try {
    assert.equal((await call('/api/session', 'GET', 'legacy')).status, 200);
    const details = {
      latitude: -7.4, longitude: 108.1, observedAt: '2026-11-19T18:00:00+07:00',
      timeZone: 'WIB', weather: 'Cerah', instrument: { secret: 'private' }, email: 'private@example.test',
      sessionToken: 'private-session', reviewNote: 'private review', preferences: { theme: 'dark' },
    };
    db.prepare(`INSERT INTO posts
      (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run('legacy-post', 'legacy', 'Legacy', 'diskusi', 'Legacy', 'Public text', 'Tasik', JSON.stringify(details), null, '', new Date().toISOString());
    const response = await call('/api/posts');
    assert.equal(response.status, 200);
    const posts = await response.json();
    const post = posts.find((item) => item.id === 'legacy-post');
    assert.ok(post);
    assert.equal(post.latitude, details.latitude);
    assert.equal(post.weather, details.weather);
    assert.equal(post.instrument, undefined);
    assert.equal(post.email, undefined);
    assert.equal(post.sessionToken, undefined);
    assert.equal(post.reviewNote, '');
    assert.equal(post.preferences, undefined);
    assert.equal(Object.hasOwn(post, 'details'), false);
    const detailResponse = await call('/api/posts/legacy-post');
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json();
    assert.equal(detail.id, 'legacy-post');
    assert.equal(detail.email, undefined);
    assert.equal(detail.sessionToken, undefined);
    assert.equal(detail.reviewNote, '');
  } finally { db.close(); }
});

test('agenda deletion requires current membership even with a stale coordinator', async () => {
  const { db, call } = await setup();
  try {
    await call('/api/session', 'GET', 'alice');
    db.prepare("INSERT INTO group_coordinators(group_id,user_id) VALUES('nusantara','alice')").run();
    db.prepare("INSERT INTO agendas(id,group_id,title,body,date,location,created_by,created) VALUES(?,?,?,?,?,?,?,?)")
      .run('agenda-stale', 'nusantara', 'Agenda stale', 'Isi agenda', '2026-12-20', '', 'alice', new Date().toISOString());
    const response = await call('/api/agendas/agenda-stale', 'DELETE', 'alice', {});
    assert.equal(response.status, 403);
    assert.ok(db.prepare("SELECT id FROM agendas WHERE id='agenda-stale'").get());
  } finally { db.close(); }
});

test('public rukyat map applies the scalar metadata allowlist', async () => {
  const { db, call } = await setup();
  try {
    await call('/api/session', 'GET', 'map-author');
    db.prepare("UPDATE users SET username='map-author',avatar_url='https://example.test/map-author.jpg' WHERE id='map-author'").run();
    db.prepare(`INSERT INTO posts
      (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
      .run('map-post', 'map-author', 'Map Author', 'rukyat', 'Map', 'Public text', 'Tasik',
        JSON.stringify({ latitude: { secret: 'private' }, longitude: 108.1, weather: { secret: 'private' }, instrument: 'Teleskop', email: 'private@example.test' }),
        null, 'verified', new Date().toISOString());
    const response = await call('/api/rukyat-map');
    assert.equal(response.status, 200);
    const [post] = await response.json();
    assert.equal(post.longitude, 108.1);
    assert.equal(post.instrument, 'Teleskop');
    assert.equal(post.authorUsername, 'map-author');
    assert.equal(post.authorAvatarUrl, 'https://example.test/map-author.jpg');
    assert.equal(post.latitude, undefined);
    assert.equal(post.weather, undefined);
    assert.equal(post.email, undefined);
    assert.equal(post.details, undefined);
  } finally { db.close(); }
});

test('Hisab API requires login and validates authenticated inputs', async () => {
  const { db, call } = await setup();
  try {
    const request = { site: 'tasik', start: '2026-02-18', method: 'comparison' };
    assert.equal((await call('/api/hisab', 'POST', null, request)).status, 401);
    assert.equal((await call('/api/hisab', 'POST', 'observer', { ...request, site: 'unknown' })).status, 400);
    assert.equal((await call('/api/hisab', 'POST', 'observer', { ...request, start: '2026-02-30' })).status, 400);
    assert.equal((await call('/api/hisab', 'POST', 'observer', { ...request, observationMode: 'invalid' })).status, 400);
    assert.equal((await call('/api/hisab', 'POST', 'observer', { ...request, observationMode: 'manual-date', observationDate: '2026-02-30' })).status, 422);
  } finally { db.close(); }
});

test('saved hisab preserves reference-eve mode and signed conjunction timing', async () => {
  const { db, call } = await setup();
  try {
    const response = await call('/api/hisab', 'POST', 'observer', { site: 'tasik', start: '2026-02-18', method: 'comparison', observationMode: 'reference-eve' });
    assert.equal(response.status, 200);
    const result = await response.json(); assert.equal(result.saved, true); assert.ok(result.age < 0); assert.equal(result.meets, null);
    const stored = JSON.parse(db.prepare('SELECT result FROM calculations WHERE id=?').get(result.id).result);
    assert.equal(stored.observationMode, 'reference-eve'); assert.equal(stored.sunset, result.sunset); assert.equal(stored.meets, null);
    const manualResponse = await call('/api/hisab', 'POST', 'observer', { site: 'tasik', start: '2026-02-18', method: 'comparison', observationMode: 'manual-date', observationDate: '2026-02-19' });
    assert.equal(manualResponse.status, 200);
    const manual = await manualResponse.json();
    const manualStored = JSON.parse(db.prepare('SELECT result FROM calculations WHERE id=?').get(manual.id).result);
    assert.equal(manualStored.observationMode, 'manual-date'); assert.equal(manualStored.observationDate, '2026-02-19'); assert.equal(manualStored.sunset, manual.sunset);
  } finally { db.close(); }
});

test('public community reads work on the initial schema without migrating it', async () => {
  const { db, call } = await setup({ initialSchemaOnly: true });
  try {
    db.prepare("INSERT INTO users(id,email,name,created) VALUES('old-author','old@example.test','Pengamat Lama','2026-12-18T09:00:00Z')").run();
    db.prepare("INSERT INTO users(id,email,name,created) VALUES('old-commenter','commenter-old@example.test','Komentar Lama','2026-12-18T09:00:00Z')").run();
    db.prepare(`INSERT INTO posts
      (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES('old-post','old-author','Nama Lama','rukyat','Laporan lama','Isi publik','Tasik','{}',NULL,'verified','2026-12-18T10:00:00Z')`).run();
    db.prepare("INSERT INTO comments(id,post_id,user_id,body,created) VALUES('old-comment','old-post','old-commenter','Tanggapan lama','2026-12-18T11:00:00Z')").run();
    const columnsBefore = db.prepare('PRAGMA table_info(users)').all().map((column) => column.name);

    const feedResponse = await call('/api/posts');
    assert.equal(feedResponse.status, 200);
    const feed = await feedResponse.json();
    const oldFeedPost = feed.find((post) => post.id === 'old-post');
    assert.equal(oldFeedPost.author, 'Pengamat Lama');
    assert.equal(oldFeedPost.authorUsername, undefined);
    assert.equal(oldFeedPost.authorAvatarUrl, undefined);
    assert.equal(Object.hasOwn(oldFeedPost, 'comments'), false);

    const detailResponse = await call('/api/posts/old-post');
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json();
    assert.equal(detail.author, 'Pengamat Lama');
    assert.equal(detail.comments[0].author, 'Komentar Lama');

    const mapResponse = await call('/api/rukyat-map');
    assert.equal(mapResponse.status, 200);
    assert.equal((await mapResponse.json())[0].author, 'Pengamat Lama');
    const oldPublicProfile = await call('/api/users/old-author');
    assert.equal(oldPublicProfile.status, 404);
    assert.deepEqual(db.prepare('PRAGMA table_info(users)').all().map((column) => column.name), columnsBefore);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='users_username_unique'").get(), undefined);
  } finally { db.close(); }
});

test('Worker treats an empty group id as public like the legacy feed and map', async () => {
  const { db, call } = await setup();
  try {
    // Legacy databases use an empty string for a public, non-group post. Keep
    // the D1 foreign key valid while reproducing that imported row shape.
    db.prepare("INSERT INTO groups(id,name) VALUES('','Grup lama')").run();
    db.prepare(`INSERT INTO posts
      (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES('empty-group-post',NULL,'Pengamat Publik','rukyat','Laporan publik','Isi publik','Tasik','{}','','verified','2026-12-18T10:00:00Z')`).run();
    for (const user of [null, 'observer']) {
      if (user) await call('/api/session', 'GET', user);
      const feed = await call('/api/posts', 'GET', user);
      assert.equal(feed.status, 200);
      assert.ok((await feed.json()).some((post) => post.id === 'empty-group-post'));
    }
    const map = await call('/api/rukyat-map');
    assert.equal(map.status, 200, JSON.stringify(await map.clone().json()));
    assert.ok((await map.json()).some((post) => post.id === 'empty-group-post'));
  } finally { db.close(); }
});

test('legacy anonymous serialization supports the initial profile schema without migrating it', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`
      CREATE TABLE accounts(id TEXT PRIMARY KEY,name TEXT NOT NULL);
      CREATE TABLE photos(id TEXT PRIMARY KEY,post_id TEXT,sha256 TEXT);
      CREATE TABLE likes(post_id TEXT,user_id TEXT);
      CREATE TABLE comments(id TEXT PRIMARY KEY,post_id TEXT,user_id TEXT,body TEXT,created TEXT);
      INSERT INTO accounts(id,name) VALUES('old-author','Pengamat Lama'),('old-commenter','Komentar Lama');
      INSERT INTO comments(id,post_id,user_id,body,created) VALUES('old-comment','old-legacy-post','old-commenter','Tanggapan lama','2026-12-18T11:00:00Z');
    `);
    const post = {
      id: 'old-legacy-post', user_id: 'old-author', author: 'Nama Lama', type: 'diskusi',
      title: 'Laporan lama', body: 'Isi publik', city: 'Tasik', details: '{}', group_id: '',
      status: '', review_note: '', created: '2026-12-18T10:00:00Z',
    };
    const columnsBefore = db.prepare('PRAGMA table_info(accounts)').all().map((column) => column.name);
    const detail = legacyPostView(db, post, null);
    assert.equal(detail.author, 'Pengamat Lama');
    assert.equal(detail.authorUsername, undefined);
    assert.equal(detail.authorAvatarUrl, undefined);
    assert.equal(detail.comments[0].author, 'Komentar Lama');
    assert.equal(detail.commentCount, 1);
    const [summary] = legacyPostViews(db, [post], null);
    assert.equal(summary.author, 'Pengamat Lama');
    assert.equal(summary.commentCount, 1);
    assert.equal(Object.hasOwn(summary, 'comments'), false);
    const insertComment = db.prepare('INSERT INTO comments(id,post_id,user_id,body,created) VALUES(?,?,?,?,?)');
    for (let index = 0; index < 150; index += 1) {
      const created = new Date(Date.UTC(2026, 11, 18, 12, 0, index)).toISOString();
      insertComment.run(`legacy-comment-${index}`, post.id, 'old-commenter', `Komentar ${index}`, created);
    }
    assert.equal(legacyPostView(db, post, null).comments.length, 150);
    const allComments = legacyPostView(db, post, null, { includeAllComments: true });
    assert.equal(allComments.comments.length, 151);
    assert.equal(allComments.commentCount, 151);
    assert.deepEqual(db.prepare('PRAGMA table_info(accounts)').all().map((column) => column.name), columnsBefore);
  } finally { db.close(); }
});

test('Worker community feed and detail expose public identity without loading feed comments', async () => {
  const { db, call } = await setup();
  try {
    await call('/api/session', 'GET', 'author');
    db.prepare("UPDATE users SET name='Pengamat API',username='pengamat-api',avatar_url='https://example.test/author.jpg' WHERE id='author'").run();
    db.prepare("INSERT INTO users(id,email,name,created,username,avatar_url) VALUES(?,?,?,?,?,?)")
      .run('commenter', 'commenter@example.test', 'Pengamat Komentar', new Date().toISOString(), 'pengamat-komentar', 'https://example.test/commenter.jpg');
    db.prepare(`INSERT INTO posts
      (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
      .run('identity-post', 'author', 'Nama Lama', 'diskusi', 'Identitas', 'Isi publik', 'Tasik', '{}', null, '', '2026-12-18T10:00:00.000Z');
    db.prepare('INSERT INTO comments(id,post_id,user_id,body,created) VALUES(?,?,?,?,?)')
      .run('identity-comment', 'identity-post', 'commenter', 'Komentar publik', '2026-12-18T11:00:00.000Z');

    const feedResponse = await call('/api/posts');
    assert.equal(feedResponse.status, 200);
    const feedPost = (await feedResponse.json()).find((post) => post.id === 'identity-post');
    assert.equal(feedPost.author, 'Pengamat API');
    assert.equal(feedPost.authorUsername, 'pengamat-api');
    assert.equal(feedPost.authorAvatarUrl, 'https://example.test/author.jpg');
    assert.equal(feedPost.commentCount, 1);
    assert.equal(Object.hasOwn(feedPost, 'comments'), false);

    const detailResponse = await call('/api/posts/identity-post');
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json();
    assert.equal(detail.authorUsername, 'pengamat-api');
    assert.equal(detail.comments.length, 1);
    assert.equal(detail.comments[0].authorUsername, 'pengamat-komentar');
    assert.equal(detail.comments[0].authorAvatarUrl, 'https://example.test/commenter.jpg');
    assert.equal(detail.commentCount, 1);
  } finally { db.close(); }
});

test('Worker detail keeps the default comment cap and can explicitly load all comments', async () => {
  const { db, call } = await setup();
  try {
    await call('/api/session', 'GET', 'commenter');
    db.prepare(`INSERT INTO posts
      (id,user_id,author,type,title,body,city,details,group_id,status,created)
      VALUES('paged-comments',NULL,'Redaksi PFI','diskusi','Percakapan','Isi publik','Tasik','{}',NULL,'','2026-12-18T10:00:00Z')`).run();
    const insert = db.prepare('INSERT INTO comments(id,post_id,user_id,body,created) VALUES(?,?,?,?,?)');
    for (let index = 0; index < 151; index += 1) {
      const created = new Date(Date.UTC(2026, 11, 18, 11, 0, index)).toISOString();
      insert.run(`comment-${index}`, 'paged-comments', 'commenter', `Komentar ${index}`, created);
    }
    const initialResponse = await call('/api/posts/paged-comments');
    assert.equal(initialResponse.status, 200);
    const initial = await initialResponse.json();
    assert.equal(initial.comments.length, 150);
    assert.equal(initial.commentCount, 151);
    const allResponse = await call('/api/posts/paged-comments?comments=all');
    assert.equal(allResponse.status, 200);
    const all = await allResponse.json();
    assert.equal(all.comments.length, 151);
    assert.equal(all.commentCount, 151);
    assert.equal(all.comments.at(-1).text, 'Komentar 150');
  } finally { db.close(); }
});

test('community posts retain validated categories and preserve uncategorized legacy content', async () => {
  const { db, call } = await setup();
  try {
    const base = { title: 'Kajian Falaq', body: 'Perbandingan metode pengamatan', city: 'Tasikmalaya', type: 'diskusi', publicationKind: 'penelitian' };
    const bad = await call('/api/posts', 'POST', 'researcher', { ...base, category: 'status-pribadi' });
    assert.equal(bad.status, 400);
    assert.equal((await call('/api/posts', 'POST', 'researcher', { ...base, publicationKind: 'admin', category: 'ilmu-falak' })).status, 400);
    const created = await call('/api/posts', 'POST', 'researcher', { ...base, category: 'ilmu-falak' });
    assert.equal(created.status, 201, await created.clone().text());
    const saved = await created.json();
    assert.equal(saved.type, 'diskusi');
    assert.equal(saved.publicationKind, 'penelitian');
    assert.equal(saved.category, 'ilmu-falak');
    assert.equal((await (await call(`/api/posts/${saved.id}`)).json()).category, 'ilmu-falak');
    const old = await call('/api/posts', 'POST', 'researcher', { ...base, type: 'diskusi' });
    assert.equal(old.status, 201);
    assert.equal((await old.json()).category, undefined);
  } finally { db.close(); }
});

test('general astronomy observation validates provenance and restricts photo upload to its author', async () => {
  const { db, call } = await setup();
  try {
    const details = { object:'Bulan',instrument:'Teleskop 80 mm',weather:'Cerah',result:'Kawah teramati',observedAt:'2026-11-19T18:00:00+07:00',latitude:-7.4,longitude:108.1 };
    const base = { type:'diskusi',publicationKind:'observasi',category:'observasi-langit',title:'Pengamatan Bulan',body:'Catatan kawah Bulan',city:'Tasikmalaya',details };
    assert.equal((await call('/api/posts','POST','observer',{ ...base,details:{...details,latitude:999} })).status,400);
    const response = await call('/api/posts','POST','observer',base);
    assert.equal(response.status,201,await response.clone().text());
    const post = await response.json();
    assert.equal(post.publicationKind,'observasi');
    assert.equal(post.object,'Bulan');
    const file = new Blob([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1])],{type:'image/png'});
    const form = new FormData(); form.append('photo',file,'bulan.png');
    assert.equal((await call(`/api/posts/${post.id}/photo`,'POST','other',form)).status,403);
    const uploaded = await call(`/api/posts/${post.id}/photo`,'POST','observer',form);
    assert.equal(uploaded.status,201,await uploaded.clone().text());
    const photo = await uploaded.json();
    assert.equal((await call(photo.photo)).status,200);
    assert.equal((await call(`/api/posts/${post.id}`)).status,200);
  } finally { db.close(); }
});

test('public events require an appointed coordinator and never expose private agendas', async () => {
  const { db, call } = await setup();
  try {
    await call('/api/session','GET','alice'); await call('/api/session','GET','bob');
    db.prepare("INSERT INTO groups(id,name) VALUES('g1','Kelompok Kajian')").run();
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('g1','alice')").run();
    const details={eventAt:new Date(Date.now()+86400000).toISOString(),eventLocation:'Observatorium',organizerGroup:'g1'};
    const base={type:'diskusi',publicationKind:'agenda',category:'ilmu-falak',title:'Kajian Falak',body:'Terbuka untuk umum',city:'Tasikmalaya',details};
    assert.deepEqual(await (await call('/api/community-events/organizers','GET','alice')).json(),[]);
    assert.equal((await call('/api/posts','POST','alice',base)).status,403);
    db.prepare("INSERT INTO group_coordinators(group_id,user_id) VALUES('g1','alice')").run();
    assert.deepEqual(await (await call('/api/community-events/organizers','GET','alice')).json(),[{id:'g1',name:'Kelompok Kajian'}]);
    assert.deepEqual(await (await call('/api/community-events/organizers','GET','bob')).json(),[]);
    assert.equal((await call('/api/posts','POST','bob',base)).status,403);
    assert.equal((await call('/api/posts','POST','alice',{...base,details:{...details,eventAt:'2020-01-01T00:00:00Z'}})).status,400);
    assert.equal((await call('/api/posts','POST','alice',{...base,groupId:'g1'})).status,400);
    const created=await call('/api/posts','POST','alice',base);
    assert.equal(created.status,201,await created.clone().text());
    assert.equal((await created.json()).eventLocation,'Observatorium');
    assert.equal((await call('/api/posts','GET',null)).status,200);
    assert.ok((await (await call('/api/posts')).json()).some(post=>post.publicationKind==='agenda'));
    assert.deepEqual(await (await call('/api/agendas','GET','bob')).json(),[]);
  } finally { db.close(); }
});

test('public event archive paginates beyond the feed limit without leaking group posts or accepting private cursors', async () => {
  const { db, call } = await setup();
  try {
    await call('/api/session','GET','alice');
    db.prepare("INSERT INTO groups(id,name) VALUES('g1','Kelompok')").run();
    const insert=db.prepare('INSERT INTO posts(id,user_id,author,type,title,body,city,details,group_id,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
    const date=new Date(Date.now()+86400000).toISOString();
    for(let i=0;i<125;i++) insert.run(`ev${String(i).padStart(3,'0')}`,'alice','Alice','diskusi',`Kegiatan ${i}`,'Terbuka','Tasik',JSON.stringify({publicationKind:'agenda',eventAt:date,eventLocation:'Kampus',organizerGroup:'g1'}),null,'',`2026-01-01T00:${String(Math.floor(i/60)).padStart(2,'0')}:${String(i%60).padStart(2,'0')}Z`);
    insert.run('private','alice','Alice','diskusi','Privat','Privat','Tasik',JSON.stringify({publicationKind:'agenda',eventAt:date,eventLocation:'Kampus',organizerGroup:'g1'}),'g1','','2026-01-03T00:00:00Z');
    insert.run('bad-json','alice','Alice','diskusi','Rusak','Rusak','Tasik','{',null,'','2026-01-03T00:00:00Z');
    assert.equal((await call('/api/community-events?before=private')).status,400);
    assert.equal((await call('/api/community-events?before=%3Cscript%3E')).status,400);
    let cursor='', ids=[];
    do {
      const res=await call(`/api/community-events?limit=17${cursor?`&before=${cursor}`:''}`);
      assert.equal(res.status,200,await res.clone().text());
      const page=await res.json();ids.push(...page.events.map(event=>event.id));cursor=page.nextCursor;
    } while(cursor);
    assert.equal(ids.length,125);assert.equal(new Set(ids).size,125);assert.equal(ids.includes('private'),false);
    assert.equal((await call('/api/community-events?limit=1000')).status,200);
  } finally { db.close(); }
});

test('research review is opt-in, rejects self review and keeps a traceable decision without altering rukyat', async () => {
  const { db, call } = await setup();
  try {
    for (const user of ['author','reviewer','outsider']) await call('/api/session','GET',user);
    db.prepare("UPDATE users SET role='reviewer' WHERE id='reviewer'").run();
    db.prepare("UPDATE users SET role='reviewer' WHERE id='author'").run();
    const base={type:'diskusi',title:'Penelitian arah kiblat',body:'Metode, hasil, dan diskusi',city:'Tasikmalaya',category:'arah-kiblat',publicationKind:'penelitian'};
    const published=await call('/api/posts','POST','author',base);assert.equal(published.status,201);
    const {id}=await published.json();
    assert.equal((await call(`/api/posts/${id}/research-review`,'POST','outsider',{})).status,403);
    assert.equal((await call('/api/moderation','GET','reviewer')).status,200);
    assert.equal((await (await call('/api/moderation','GET','reviewer')).json()).posts.length,0);
    assert.equal((await call(`/api/posts/${id}/research-review`,'POST','author',{})).status,200);
    assert.equal((await call(`/api/posts/${id}/research-review`,'POST','author',{})).status,409);
    assert.equal((await (await call('/api/moderation','GET','reviewer')).json()).posts[0].id,id);
    assert.equal((await call(`/api/moderation/posts/${id}`,'POST','author',{decision:'verified',note:'Saya menyetujui penelitian sendiri'})).status,403);
    const note='Metode dan sumber data telah ditelaah.';
    assert.equal((await call(`/api/moderation/posts/${id}`,'POST','reviewer',{decision:'revision',note})).status,200);
    assert.equal((await (await call(`/api/posts/${id}`,'GET','author')).json()).reviewNote,note);
    assert.equal((await call(`/api/posts/${id}/research`,'PUT','outsider',{title:'Perbaikan penelitian',body:'Sumber lengkap',category:'arah-kiblat'})).status,403);
    const edited=await call(`/api/posts/${id}/research`,'PUT','author',{title:'Penelitian revisi',body:'Sumber dan metode lengkap',category:'arah-kiblat'});
    assert.equal(edited.status,200,await edited.clone().text());
    assert.equal((await edited.json()).title,'Penelitian revisi');
    assert.equal((await call(`/api/posts/${id}/research-review`,'POST','author',{})).status,200);
    assert.equal((await call(`/api/posts/${id}/research`,'PUT','author',{title:'Selip',body:'Selip',category:'arah-kiblat'})).status,409);
    assert.equal((await call(`/api/moderation/posts/${id}`,'POST','reviewer',{decision:'verified',note:'Metode dan data lengkap setelah revisi.'})).status,200);
    assert.equal((await (await call(`/api/posts/${id}`)).json()).status,'verified');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM reviews WHERE entity_id=?').get(id).n,2);
    assert.equal((await call(`/api/posts/${id}/research-review`,'POST','author',{})).status,409);
  } finally { db.close(); }
});

test('notifications are scoped to the account and link to real activity and public events', async () => {
  const { db,call }=await setup();
  try {
    for(const name of ['alice','bob','eve']) await call('/api/session','GET',name);
    assert.equal((await call('/api/notifications')).status,401);
    const base={type:'diskusi',title:'Diskusi falak',body:'Data falak',city:'Tasikmalaya',category:'ilmu-falak'};
    const created=await call('/api/posts','POST','alice',base);
    const post=await created.json();
    assert.equal((await call(`/api/posts/${post.id}/comments`,'POST','bob',{text:'Komentar berguna'})).status,201);
    assert.equal((await call(`/api/posts/${post.id}/like`,'POST','eve',{liked:true})).status,200);
    const own=await (await call('/api/notifications','GET','alice')).json();
    assert.ok(own.some(item=>item.kind==='comment'&&item.path===`komunitas/${post.id}`));
    assert.ok(own.some(item=>item.kind==='like'&&item.path===`komunitas/${post.id}`));
    assert.equal((await (await call('/api/notifications','GET','bob')).json()).some(item=>item.kind==='comment'),false);
    db.prepare("INSERT INTO groups(id,name) VALUES('g1','Kelompok')").run();
    const details={publicationKind:'agenda',eventAt:new Date(Date.now()+86400000).toISOString(),eventLocation:'Kampus',organizerGroup:'g1'};
    db.prepare('INSERT INTO posts(id,user_id,author,type,title,body,city,details,group_id,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('public-event','alice','Alice','diskusi','Seminar publik','Kajian','Tasik',JSON.stringify(details),null,'',new Date().toISOString());
    db.prepare('INSERT INTO posts(id,user_id,author,type,title,body,city,details,group_id,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('private-event','alice','Alice','diskusi','Agenda privat','Kajian','Tasik',JSON.stringify(details),'g1','',new Date().toISOString());
    const guest=await (await call('/api/notifications','GET','eve')).json();
    assert.ok(guest.some(item=>item.id==='event-public-event'));
    assert.equal(guest.some(item=>item.id==='event-private-event'),false);
  } finally {db.close();}
});

test('authors edit/delete only their own ordinary posts, owner acts without a reason and leaves durable audit', async () => {
  const {db,call,objects}=await setup();
  try {
    for(const user of ['author','other','admin','site-owner']) await call('/api/session','GET',user);
    db.prepare("UPDATE users SET role='admin' WHERE id='admin'").run();
    db.prepare("INSERT INTO user_owner_flags(user_id,is_owner) VALUES('site-owner',1)").run();
    const base={type:'diskusi',title:'Diskusi falak',body:'Metode awal yang jelas',city:'Tasikmalaya',category:'ilmu-falak'};
    const created=await call('/api/posts','POST','author',base);assert.equal(created.status,201);
    const {id}=await created.json();
    const edit={title:'Diskusi falak revisi',body:'Metode baru yang lebih jelas',category:'arah-kiblat'};
    assert.equal((await call(`/api/posts/${id}`,'PUT','other',edit)).status,403);
    assert.equal((await call(`/api/posts/${id}`,'PUT','admin',edit)).status,403);
    assert.equal((await call(`/api/posts/${id}`,'PUT','author',{...edit,category:'kategori-palsu'})).status,400);
    const own=await call(`/api/posts/${id}`,'PUT','author',edit);
    assert.equal(own.status,200,await own.clone().text());
    assert.equal((await own.json()).category,'arah-kiblat');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM post_management_audit').get().n,0);
    assert.equal((await call(`/api/posts/${id}`,'PUT','site-owner',edit)).status,400); // unchanged content
    const ownerEdit=await call(`/api/posts/${id}`,'PUT','site-owner',{...edit,body:'Dikoreksi oleh pengelola'});
    assert.equal(ownerEdit.status,200,await ownerEdit.clone().text());
    assert.equal((await ownerEdit.json()).authorId,'author');
    assert.equal(db.prepare("SELECT action,actor_id,author_id,outcome FROM post_management_audit WHERE post_id=?").get(id).actor_id,'site-owner');
    assert.equal((await call('/api/post-management/audit','GET','author')).status,403);
    const history=await (await call('/api/post-management/audit','GET','site-owner')).json();
    assert.ok(history.some(row=>row.post_id===id&&row.reason==='Tindakan pengelolaan oleh Developers PFI (tanpa alasan yang diisi)'));
    assert.equal(history[0].body,undefined);
    assert.equal((await call(`/api/posts/${id}`,'DELETE','other',{confirmation:'HAPUS KIRIMAN'})).status,403);
    assert.equal((await call(`/api/posts/${id}`,'DELETE','site-owner',{})).status,400);
    const removed=await call(`/api/posts/${id}`,'DELETE','site-owner',{confirmation:'HAPUS KIRIMAN'});
    assert.equal(removed.status,200,await removed.clone().text());
    assert.equal((await call(`/api/posts/${id}`)).status,404);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM post_management_audit WHERE post_id=? AND action='delete' AND outcome='completed'").get(id).n,1);
    const second=await (await call('/api/posts','POST','author',base)).json();
    assert.equal((await call(`/api/posts/${second.id}`,'DELETE','author',{confirmation:'HAPUS KIRIMAN'})).status,200);
    assert.equal((await call(`/api/posts/${second.id}`)).status,404);
  } finally {db.close();}
});

test('verified rukyat cannot be edited by author and owner edit revokes verification; fanpage is managed separately', async () => {
  const {db,call}=await setup();
  try {
    await call('/api/session','GET','author');await call('/api/session','GET','site-owner');
    db.prepare("INSERT INTO user_owner_flags(user_id,is_owner) VALUES('site-owner',1)").run();
    const details={latitude:-7.4,longitude:108.1,elevation:700,observedAt:'2026-11-19T18:00:00+07:00',timeZone:'WIB',instrument:'Teleskop',weather:'Cerah',visibility:'Terlihat'};
    db.prepare('INSERT INTO posts(id,user_id,author,type,title,body,city,details,group_id,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('verified-report','author','Author','rukyat','Rukyat awal','Laporan awal','Tasikmalaya',JSON.stringify(details),null,'verified',new Date().toISOString());
    const edit={title:'Rukyat diperbaiki',body:'Catatan baru',category:'hisab-rukyat'};
    assert.equal((await call('/api/posts/verified-report','PUT','author',edit)).status,409);
    const changed=await call('/api/posts/verified-report','PUT','site-owner',edit);
    assert.equal(changed.status,200,await changed.clone().text());
    assert.equal((await changed.json()).status,'pending');
    assert.equal((await call('/api/posts/verified-report')).status,404);
    assert.equal((await call('/api/posts/verified-report','GET','author')).status,200);
  } finally {db.close();}
});

test('deleting an authored observation removes its stored photo and dependent activity', async () => {
  const {db,call,objects}=await setup();
  try {
    const details={object:'Bulan',instrument:'Teleskop',weather:'Cerah',result:'Terlihat kawah',observedAt:'2026-11-19T18:00:00+07:00',latitude:-7.4,longitude:108.1};
    const created=await call('/api/posts','POST','author',{type:'diskusi',publicationKind:'observasi',title:'Observasi bulan',body:'Data kawah bulan',city:'Tasikmalaya',category:'observasi-langit',details});
    assert.equal(created.status,201);const post=await created.json();
    const png=new Blob([new Uint8Array([137,80,78,71,13,10,26,10,1])],{type:'image/png'});
    const form=new FormData();form.append('photo',png,'bulan.png');
    const uploaded=await call(`/api/posts/${post.id}/photo`,'POST','author',form);
    assert.equal(uploaded.status,201);
    assert.equal(objects.size,1);
    assert.equal((await call(`/api/posts/${post.id}/comments`,'POST','other',{text:'Terima kasih'})).status,201);
    const removed=await call(`/api/posts/${post.id}`,'DELETE','author',{confirmation:'HAPUS KIRIMAN'});
    assert.equal(removed.status,200,await removed.clone().text());
    assert.equal(objects.size,0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM comments WHERE post_id=?').get(post.id).n,0);
  } finally {db.close();}
});

test('only a real owner can publish an official editorial post; actor remains owner', async () => {
  const {db,call}=await setup();
  try {
    await call('/api/session','GET','member');
    await call('/api/session','GET','site-owner');
    db.prepare("INSERT INTO user_owner_flags(user_id,is_owner) VALUES('site-owner',1)").run();
    const payload={type:'diskusi',publicationKind:'redaksi',category:'ilmu-falak',title:'Panduan redaksi',body:'Panduan untuk pengamat',city:'Tasikmalaya'};
    assert.equal((await call('/api/posts','POST','member',payload)).status,403);
    const forged=await call('/api/posts','POST','member',{...payload,publicationKind:undefined,details:{publicationKind:'redaksi',category:'ilmu-falak'}});
    assert.equal(forged.status,201);
    const forgedPost=await forged.json();
    assert.notEqual(forgedPost.publicationKind,'redaksi');
    assert.equal((await call('/api/posts','POST','site-owner',{...payload,groupId:'some-group'})).status,403);
    const result=await call('/api/posts','POST','site-owner',payload);
    assert.equal(result.status,201,await result.clone().text());
    const post=await result.json();
    assert.equal(post.authorId,'site-owner');
    assert.equal(post.authorRole,'owner');
    assert.equal(post.publicationKind,'redaksi');
    assert.equal(db.prepare('SELECT user_id FROM posts WHERE id=?').get(post.id).user_id,'site-owner');
    const feedItem=(await (await call('/api/posts','GET')).json()).find(row=>row.id===post.id);
    assert.equal(feedItem.publicationKind,'redaksi');
    assert.equal(feedItem.authorRole,'owner');
    const editorials=await (await call('/api/editorial-posts')).json();
    assert.ok(editorials.some(item=>item.id===post.id));
    assert.ok(editorials.some(item=>item.id==='panduan-pengamat'));
    assert.ok(!editorials.some(item=>item.id===forgedPost.id));
    const ownerSession=await (await call('/api/session','GET','site-owner')).json();
    assert.equal(ownerSession.account.role,'owner');
    assert.equal(ownerSession.account.verification,'verified');
    assert.equal((await call('/api/verification','POST','site-owner',{evidence:'Tanda verifikasi untuk pengembang utama'})).status,409);
    assert.equal((await (await call('/api/session','GET','member')).json()).account.verification,'none');
  }finally{db.close();}
});

test('authenticated CRUD does not run DDL against an already migrated D1 database', async () => {
  const {db,env,call}=await setup();
  try {
    await call('/api/session','GET','author');
    await call('/api/session','GET','site-owner');
    db.prepare("INSERT INTO user_owner_flags(user_id,is_owner) VALUES('site-owner',1)").run();
    const original=env.falaq.prepare.bind(env.falaq);
    env.falaq.prepare=sql=>{
      if (/^\s*(CREATE|ALTER|DROP)\b/i.test(sql)) throw new Error('D1 schema writes are forbidden during a normal request');
      return original(sql);
    };
    const payload={type:'diskusi',title:'Judul awal',body:'Isi awal',city:'Tasikmalaya',category:'ilmu-falak'};
    const created=await call('/api/posts','POST','author',payload);
    assert.equal(created.status,201,await created.clone().text());
    const {id}=await created.json();
    const edited=await call(`/api/posts/${id}`,'PUT','author',{title:'Judul baru',body:'Isi baru',category:'ilmu-falak'});
    assert.equal(edited.status,200,await edited.clone().text());
    const changed=await call(`/api/posts/${id}`,'PUT','site-owner',{title:'Judul redaksi',body:'Isi baru',category:'ilmu-falak'});
    assert.equal(changed.status,200,await changed.clone().text());
    assert.equal((await call('/api/post-management/audit','GET','site-owner')).status,200);
    const removed=await call(`/api/posts/${id}`,'DELETE','author',{confirmation:'HAPUS KIRIMAN'});
    assert.equal(removed.status,200,await removed.clone().text());
  }finally{db.close();}
});
