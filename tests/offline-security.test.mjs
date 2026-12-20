import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('service worker bypasses API responses so authenticated data is not cached', async () => {
  const source = await readFile(new URL('../scripts/offline.mjs', import.meta.url), 'utf8');
  assert.match(source, /pathname\.startsWith\('\/api\/'\)\)return/);
  assert.match(source, /keys\.filter\(k=>k\.startsWith\('pfi-'\)&&k!==CACHE\)/);
});
