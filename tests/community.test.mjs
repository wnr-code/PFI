import test from 'node:test';
import assert from 'node:assert/strict';
import { observationTimestamp, toLocalInputValue, zoneForOffset } from '../src/lib/community.js';

test('observation timestamps preserve the selected Indonesian zone and offset', () => {
  assert.equal(zoneForOffset(7), 'WIB');
  assert.equal(zoneForOffset(8), 'WITA');
  assert.equal(zoneForOffset(9), 'WIT');
  assert.equal(zoneForOffset(0), null);
  assert.deepEqual(observationTimestamp('2026-12-18T18:30', 7), {
    observedAt: '2026-12-18T18:30:00+07:00', timeZone: 'WIB', utcOffsetMinutes: 420,
  });
  assert.equal(observationTimestamp('2026-12-18T18:30:15', 9).observedAt, '2026-12-18T18:30:15+09:00');
  assert.throws(() => observationTimestamp('2026-12-18T18:30', 0), /WIB, WITA, atau WIT/);
  assert.throws(() => observationTimestamp('tidak-valid', 7), /valid/);
  assert.throws(() => observationTimestamp('2026-02-31T18:30', 7), /tidak valid/);
  assert.throws(() => observationTimestamp('2026-12-18T25:30', 7), /tidak valid/);
});

test('datetime-local values use the location offset without shifting the displayed wall time', () => {
  const value = toLocalInputValue('2026-12-18T04:00:00.000Z', 7);
  assert.equal(value, '2026-12-18T11:00');
  assert.equal(toLocalInputValue('not-a-date', 7), '');
});
