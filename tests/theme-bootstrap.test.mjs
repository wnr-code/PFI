import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const bootstrap = readFileSync(new URL('../public/theme-init.js', import.meta.url), 'utf8');
function boot(values = {}, blocked = false) {
  const dataset = {};
  const localStorage = { getItem(key) { if (blocked) throw new Error('blocked'); return values[key] ?? null; } };
  runInNewContext(bootstrap, { document: { documentElement: { dataset } }, localStorage });
  return dataset;
}
test('appearance bootstrap restores each supported palette and red mode before paint', () => {
  for (const theme of ['monochrome','solar','atlas','amber','bento']) {
    assert.deepEqual(boot({'pfi:theme':theme,'pfi:red-vision':'on'}), {theme, redVision:'on'});
  }
});
test('appearance bootstrap safely falls back for invalid or blocked storage', () => {
  assert.deepEqual(boot({'pfi:theme':'unknown','pfi:red-vision':'bad'}), {theme:'monochrome', redVision:'off'});
  assert.deepEqual(boot({}, true), {theme:'monochrome', redVision:'off'});
});

test('appearance bootstrap migrates legacy day and night preferences', () => {
  assert.deepEqual(boot({'pfi:theme':'day'}), {theme:'solar', redVision:'off'});
  assert.deepEqual(boot({'pfi:theme':'night'}), {theme:'monochrome', redVision:'off'});
});
