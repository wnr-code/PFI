import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onGrantedLocation } from '../src/lib/auto-location.js';
const tick = () => new Promise(resolve => setImmediate(resolve));
test('automatic GPS runs only on previously granted permission and once per transition', async () => {
  let callback; const status = { state: 'prompt', addEventListener(_name, fn) { callback = fn; }, removeEventListener() {} };
  const calls = [];
  const unsubscribe = onGrantedLocation(() => calls.push('GPS'), { query: async () => status });
  await tick(); assert.deepEqual(calls, []);
  status.state = 'granted'; callback(); callback(); assert.deepEqual(calls, ['GPS']);
  status.state = 'denied'; callback(); status.state = 'granted'; callback(); assert.deepEqual(calls, ['GPS', 'GPS']);
  unsubscribe();
});
test('unsupported and denied permission never trigger a prompt', async () => {
  let calls = 0;
  onGrantedLocation(() => calls++, null);
  onGrantedLocation(() => calls++, { query: async () => ({ state: 'denied', addEventListener() {} }) });
  await tick(); assert.equal(calls, 0);
});
