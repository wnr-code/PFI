import test from 'node:test';
import assert from 'node:assert/strict';
import { deltaTAdDurrul, bookDeltaTForDateTD } from '../src/lib/adDurrulDeltaT.js';

// Source: Kemenag RI 2025 translation of al-Durru al-Aniq, printed pp. 14–15,
// PDF pages 23–24. Printed examples use Gregorian dates.
test('book approximate delta T matches both worked examples', () => {
  assert.ok(Math.abs(deltaTAdDurrul({ year:571, month:4, day:10 }).seconds - 5013.990359) < 0.0001);
  assert.ok(Math.abs(deltaTAdDurrul({ year:2016, month:3, day:9 }).seconds - 69.60156535) < 0.0001);
});
test('every printed piecewise branch is finite and intervals follow source boundaries', () => {
  for (const year of [-1000,-500,-499,499,500,501,1599,1600,1601,1699,1700,1701,1799,1800,1801,1859,1860,1861,1899,1900,1901,1919,1920,1921,1940,1941,1942,1960,1961,1962,1985,1986,1987,2004,2005,2006,2049,2050,2051,2149,2150,2151]) {
    assert.ok(Number.isFinite(deltaTAdDurrul({year,month:1,day:1}).seconds), String(year));
  }
  assert.equal(deltaTAdDurrul({year:2004,month:12,day:25}).interval, '1986..2005');
  assert.equal(deltaTAdDurrul({year:2049,month:12,day:25}).interval, '2005..2050');
});
test('book delta T refuses invalid dates instead of normalizing them', () => {
  assert.throws(() => deltaTAdDurrul({year:2016,month:2,day:30}), RangeError);
  assert.throws(() => deltaTAdDurrul({year:2015,month:2,day:29}), RangeError);
  assert.ok(Number.isFinite(deltaTAdDurrul({year:2016,month:2,day:29}).seconds));
});

test('book-row helper refuses historic calendar dates and accepts modern rows only', () => {
  assert.throws(() => bookDeltaTForDateTD('0621-08-23'), /Kalender/);
  assert.throws(() => bookDeltaTForDateTD('2016-02-30'), /Tanggal/);
  assert.ok(Math.abs(bookDeltaTForDateTD('2016-03-09').seconds - 69.60156535) < 0.0001);
});
