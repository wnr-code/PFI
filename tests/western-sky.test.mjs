import test from 'node:test';
import assert from 'node:assert/strict';
import { projectWesternSky } from '../src/lib/westernSky.js';

test('western sky projects azimuth and altitude to the labelled axes', () => {
  assert.deepEqual(projectWesternSky({az:240,alt:0}), {left:10,bottom:8});
  assert.deepEqual(projectWesternSky({az:270,alt:45}), {left:50,bottom:50});
  assert.deepEqual(projectWesternSky({az:300,alt:90}), {left:90,bottom:92});
});
test('western sky omits invalid, below-horizon and out-of-field positions', () => {
  for (const position of [null, {}, {az:239.9,alt:0}, {az:300.1,alt:0}, {az:270,alt:-0.1}, {az:270,alt:90.1}, {az:NaN,alt:0}]) assert.equal(projectWesternSky(position), null);
});
