import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceLocation, validDeviceCoordinates } from '../src/lib/device-location.js';

test('device GPS accepts equator/prime meridian and rejects invalid coordinates', () => {
  assert.equal(validDeviceCoordinates({ latitude: 0, longitude: 0 }), true);
  assert.equal(validDeviceCoordinates({ latitude: 91, longitude: 10 }), false);
  assert.equal(validDeviceCoordinates({ latitude: NaN, longitude: 10 }), false);
});
test('GPS retries timeout with lower accuracy but not denied permission', async () => {
  const calls = [];
  const gps = { getCurrentPosition(success, fail, options) {
    calls.push(options.enableHighAccuracy);
    if (options.enableHighAccuracy) fail({ code: 3 });
    else success({ coords: { latitude: -7.3, longitude: 108.2, altitude: null } });
  } };
  assert.equal((await deviceLocation(gps, true)).latitude, -7.3);
  assert.deepEqual(calls, [true, false]);
  calls.length = 0;
  await assert.rejects(deviceLocation({ getCurrentPosition(_ok, fail) { calls.push(true); fail({ code: 1 }); } }, true), /Izin lokasi ditolak/);
  assert.equal(calls.length, 1);
});
test('insecure origin and invalid coordinates cannot be used', async () => {
  await assert.rejects(deviceLocation({}, false), /HTTPS/);
  await assert.rejects(deviceLocation({ getCurrentPosition(ok) { ok({ coords: { latitude: 500, longitude: 0 } }); } }, true), /tidak valid/);
});
