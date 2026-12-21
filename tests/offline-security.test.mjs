import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('service worker bypasses API responses so authenticated data is not cached', async () => {
  const source = await readFile(new URL('../scripts/offline.mjs', import.meta.url), 'utf8');
  assert.match(source, /pathname\.startsWith\('\/api\/'\)\)return/);
  assert.match(source, /keys\.filter\(k=>k\.startsWith\('pfi-'\)&&k!==CACHE\)/);
});

test('standalone privacy navigation never replaces offline app shell and falls back to its own cached page', async () => {
  const { runInNewContext } = await import('node:vm');
  const source = await readFile(new URL('../scripts/offline.mjs', import.meta.url), 'utf8');
  const template = source.split("await writeFile('dist/sw.js',`")[1]?.split('`);')[0];
  assert.ok(template, 'generated service worker source is available');
  const script = template.replace('${JSON.stringify(cache)}', JSON.stringify('pfi-test')).replace('${JSON.stringify(assets)}', JSON.stringify(['/index.html','/kebijakan-privasi.html']));
  const listeners = {}, writes = [], lookups = [];
  let online = true, status = 200;
  const ctx = {
    URL, Response, location: { origin: 'https://pfi.test' },
    self: { addEventListener(type, handler) { listeners[type]=handler; }, clients: { claim: async()=>{} }, skipWaiting: async()=>{} },
    caches: { open: async()=>({put:async(key)=>writes.push(key)}), match:async(key)=>{lookups.push(key);return new Response(`cached:${key}`);} },
    fetch: async()=>{if(!online)throw new Error('offline'); return new Response('network', {status});},
  };
  runInNewContext(script,ctx);
  const visit = async path => {
    let result;
    listeners.fetch({ request:{method:'GET',mode:'navigate',url:`https://pfi.test${path}`}, respondWith(promise){result=promise;} });
    const response=await result; await Promise.resolve(); await Promise.resolve(); return response;
  };
  assert.equal(await (await visit('/kebijakan-privasi.html')).text(),'network');
  assert.equal(await (await visit('/kebijakan-privasi')).text(),'network');
  assert.deepEqual(writes,[]);
  await visit('/beranda');
  assert.deepEqual(writes,['/index.html']);
  status=404; await visit('/not-found');
  assert.deepEqual(writes,['/index.html']);
  online=false;
  assert.equal(await (await visit('/kebijakan-privasi.html')).text(),'cached:/kebijakan-privasi.html');
  assert.equal(await (await visit('/kebijakan-privasi')).text(),'cached:/kebijakan-privasi.html');
  assert.equal(await (await visit('/beranda')).text(),'cached:/index.html');
  assert.deepEqual(lookups,['/kebijakan-privasi.html','/kebijakan-privasi.html','/index.html']);
});

test('privacy policy is public static HTML and explicitly identifies unfinished policy decisions', async()=>{
 const html=await readFile(new URL('../public/kebijakan-privasi.html',import.meta.url),'utf8');
 assert.match(html,/<!doctype html>/i);assert.match(html,/<html lang="id">/);
 assert.match(html,/<h1>Kebijakan Privasi<\/h1>/);assert.match(html,/Draf untuk ditinjau pengelola/);
 assert.match(html,/mailto:godevapp2@gmail\.com/);
 assert.match(html,/prosedur permintaan data masih perlu ditetapkan/);
 assert.match(html,/Google OpenID Connect/);assert.match(html,/Cloudflare D1/);assert.match(html,/Cloudflare R2/);
 assert.doesNotMatch(html,/<script/i);
 const build=await readFile(new URL('../scripts/build.mjs',import.meta.url),'utf8');
 assert.match(build,/'kebijakan-privasi\.html'/);
});
