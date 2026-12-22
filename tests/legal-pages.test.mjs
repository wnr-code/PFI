import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('terms of service is public static HTML with review notes and no scripts', async () => {
  const html = await readFile(new URL('../public/syarat-dan-ketentuan.html', import.meta.url), 'utf8');
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<html lang="id">/);
  assert.match(html, /<h1>Syarat dan Ketentuan<\/h1>/);
  assert.match(html, /Draf untuk ditinjau pengelola/);
  assert.match(html, /Google OpenID Connect/);
  assert.match(html, /Kebijakan Privasi/);
  assert.doesNotMatch(html, /<script/i);
});

test('terms of service is included in the build and offline navigation', async () => {
  const build = await readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
  const offline = await readFile(new URL('../scripts/offline.mjs', import.meta.url), 'utf8');
  assert.match(build, /'syarat-dan-ketentuan\.html'/);
  assert.match(offline, /'\/syarat-dan-ketentuan'/);
  assert.match(offline, /'\/syarat-dan-ketentuan\.html'/);
});
