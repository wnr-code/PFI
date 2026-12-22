import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../worker/index.js';
import { createGoogleSession } from '../worker/google-sessions.js';

// Executes real SQL and migrations in memory. Google sessions are isolated
// test doubles; no external identity service is contacted.
async function setup() {
  const db = new DatabaseSync(':memory:');
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).filter(f => f.endsWith('.sql')).sort()) db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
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
    assert.equal(post.latitude, undefined);
    assert.equal(post.weather, undefined);
    assert.equal(post.email, undefined);
    assert.equal(post.details, undefined);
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
