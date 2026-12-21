import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../worker/index.js';

// Executes real SQL and migrations in memory; the identity provider and R2 are isolated test doubles.
async function setup() {
  const db = new DatabaseSync(':memory:');
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).filter(f => f.endsWith('.sql')).sort()) db.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
  const d1 = { prepare(sql) {
    const statement = db.prepare(sql); let args = [];
    return { bind(...v) { args = v; return this; }, async all() { return { results: statement.all(...args) }; }, async first() { return statement.get(...args) || null; }, async run() { const result = statement.run(...args); return { success: true, meta: { changes: Number(result.changes) } }; } };
  }, async batch(statements) { const results = []; for (const statement of statements) { try { results.push(await statement.all()); } catch (e) { if (!/does not return data/i.test(e.message)) throw e; results.push(await statement.run()); } } return results; } };
  const objects = new Map();
  const r2 = { async put(key, value) { objects.set(key, value); }, async get(key) { const bytes = objects.get(key); return bytes ? { body: new Blob([bytes]).stream() } : null; }, async delete(key) { objects.delete(key); } };
  return { db, env: { falaq: d1, r2falaq: r2, SUPABASE_URL: 'https://identity.test', SUPABASE_ANON_KEY: 'public-test-key' }, objects };
}

test('local SQL integration: coordinator transfer checks membership and private R2 photos stay private', async () => {
  const { db, env, objects } = await setup();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => { const id = options.headers.authorization.replace('Bearer ', ''); return Response.json({ id, email: `${id}@example.test`, user_metadata: { name: id } }); };
  const call = (path, method = 'GET', user = null, body = undefined) => worker.fetch(new Request(`https://pfi.test${path}`, { method, headers: { ...(user ? { Authorization: `Bearer ${user}` } : {}), ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}) }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined }), env, {});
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
    const form = new FormData(); form.append('photo', new Blob([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1])], { type: 'image/png' }), 'test.png');
    const upload = await call(`/api/posts/${id}/photo`, 'POST', 'alice', form); assert.equal(upload.status, 201);
    const photo = await upload.json(); assert.equal(objects.size, 1);
    assert.equal((await call(photo.photo)).status, 401);
    assert.equal((await call(photo.photo, 'GET', 'alice')).status, 200);
    const map = await call('/api/rukyat-map'); assert.deepEqual(await map.json(), []);
  } finally { globalThis.fetch = originalFetch; db.close(); }
});

test('saved hisab preserves reference-eve mode and signed conjunction timing',async()=>{
 const {db,env}=await setup(),originalFetch=globalThis.fetch;
 globalThis.fetch=async()=>Response.json({id:'observer',email:'observer@example.test',user_metadata:{name:'Observer'}});
 try {
  const request=new Request('https://pfi.test/api/hisab',{method:'POST',headers:{authorization:'Bearer observer','content-type':'application/json'},body:JSON.stringify({site:'tasik',start:'2026-02-18',method:'comparison',observationMode:'reference-eve'})});
  const response=await worker.fetch(request,env,{});assert.equal(response.status,200);
  const result=await response.json();assert.equal(result.saved,true);assert.ok(result.age<0);assert.equal(result.meets,null);
  const stored=JSON.parse(db.prepare('SELECT result FROM calculations WHERE id=?').get(result.id).result);
  assert.equal(stored.observationMode,'reference-eve');assert.equal(stored.sunset,result.sunset);assert.equal(stored.meets,null);
  const manualRequest=new Request('https://pfi.test/api/hisab',{method:'POST',headers:{authorization:'Bearer observer','content-type':'application/json'},body:JSON.stringify({site:'tasik',start:'2026-02-18',method:'comparison',observationMode:'manual-date',observationDate:'2026-02-19'})});
  const manualResponse=await worker.fetch(manualRequest,env,{});assert.equal(manualResponse.status,200);
  const manual=await manualResponse.json(),manualStored=JSON.parse(db.prepare('SELECT result FROM calculations WHERE id=?').get(manual.id).result);
  assert.equal(manualStored.observationMode,'manual-date');assert.equal(manualStored.observationDate,'2026-02-19');assert.equal(manualStored.sunset,manual.sunset);
 } finally {globalThis.fetch=originalFetch;db.close();}
});
