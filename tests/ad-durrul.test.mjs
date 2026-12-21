import test from 'node:test';
import assert from 'node:assert/strict';
import { ijtimaAdDurrul, interpolateTadil, nurulHilalAdDurrul } from '../src/lib/adDurrul.js';
import tables from '../src/lib/data/ad-durrul-ijtima.json' with { type: 'json' };
import illuminationTable from '../src/lib/data/ad-durrul-nurul-qamar.json' with { type: 'json' };
import { calculateHisab, SITES } from '../src/lib/astro.js';

// Golden examples from Kemenag's Ad-Durrul Aniq translation: printed pp. 11–12,
// 39–43, 45–50, and 51–56. The book rounds AM to three decimals in examples.
for (const sample of [
  {year:1434, month:8, alamah:2456481.706, corrections:[-0.0095,0.0002,0.0914,0.0071,-0.0014,0.0013,0.0085,-0.0009], am:2456482.303, utc:'2013-07-08T07:15:10.900Z'},
  {year:1434, month:9, alamah:2456511.237, corrections:[-0.0925,0.0019,0.2549,0.0157,-0.0048,0.0009,-0.0012,-0.0005], am:2456511.911, utc:'2013-08-06T21:50:42.100Z'},
  {year:1434, month:2, alamah:2456304.523, corrections:[0.0256,0.0006,-0.2510,0.0156,-0.0037,0.0037,0.0093,0.0010], am:2456304.824, utc:'2013-01-11T19:45:25.500Z'},
  {year:-52, month:2, alamah:1929715.091, corrections:[0.1474,-0.0019,-0.3751,-0.0115,0.0042,-0.0012,-0.0061,-0.0005], am:1929715.346},
]) test(`book conjunction example ${sample.year} AH month ${sample.month}`, () => {
  const result=ijtimaAdDurrul(sample.year,sample.month);
  assert.ok(Math.abs(result.alamah-sample.alamah)<0.0005);
  assert.deepEqual(result.corrections.map(x => Math.abs(x)<1e-12 ? 0 : x),sample.corrections);
  assert.ok(Math.abs(result.adjusted-sample.am)<0.001);
  if(sample.utc) assert.ok(Math.abs(Date.parse(result.utc)-Date.parse(sample.utc))<60000);
});

test('table interpolation is continuous at circular boundary and enforces data bounds', () => {
  assert.equal(tables.corrections.length,8);
  for(let i=0;i<8;i++){
    assert.equal(tables.corrections[i].length,361);
    assert.ok(tables.corrections[i].every(Number.isFinite));
    assert.equal(interpolateTadil(i,0),interpolateTadil(i,360));
    assert.ok(Math.abs(interpolateTadil(i,359.999)-interpolateTadil(i,-0.001))<1e-12);
  }
  assert.throws(()=>ijtimaAdDurrul(-181,1),RangeError);
  assert.throws(()=>ijtimaAdDurrul(1800,1),RangeError);
  assert.throws(()=>ijtimaAdDurrul(1434,13));
  assert.doesNotThrow(()=>ijtimaAdDurrul(-180,1));
  assert.doesNotThrow(()=>ijtimaAdDurrul(1799,12));
});

test('Muharram target uses Dzulhijah of the preceding Hijri year without replacing modern conjunction', () => {
  const result=calculateHisab({start:'2026-06-16',day:1,month:1,year:1448},SITES[0]);
  assert.equal(result.models.adDurrul.ijtima.year,1447);
  assert.equal(result.models.adDurrul.ijtima.month,12);
  assert.notEqual(result.conj,result.models.adDurrul.ijtima.utc);
});

// Hlm. 29 and 43: the illumination table is rounded to hundredths of a percent
// before interpolation; anomalies are the values at sunset, not conjunction.
for (const sample of [
  { elo: 4+40/60+40.39/3600, A: 195.9644, m: 183.3721, i: 175+18/60+35.9/3600, nh: 0.1683 },
  { elo: 7+40/60+1.91/3600, A: 227.8929, m: 212.9386, i: 172+18/60+45.3/3600, nh: 0.45249 },
]) test(`book Nurul Hilal example ${sample.nh}%`, () => {
  const result = nurulHilalAdDurrul({ elongation: sample.elo, lunarAnomaly: sample.A, solarAnomaly: sample.m });
  assert.ok(Math.abs(result.phaseAngle - sample.i) < 0.00004);
  assert.ok(Math.abs(result.percent - sample.nh) < 0.00001);
});

test('Nurul Qamar table uses book values, interpolation and valid input limits', () => {
  assert.equal(illuminationTable.percent.length, 181);
  // Independent sanity check against the physical fraction rounded to 0.01%.
  illuminationTable.percent.forEach((value, angle) => assert.ok(Math.abs(value - 50 * (1 + Math.cos(angle * Math.PI / 180))) < 0.0051, `table ${angle}°`));
  for (const [angle, percent] of [[0,100],[30,93.30],[60,75],[90,50],[120,25],[150,6.70],[175,0.19],[176,0.12],[180,0]]) {
    assert.equal(illuminationTable.percent[angle], percent);
  }
  assert.equal(nurulHilalAdDurrul({ elongation: 0, lunarAnomaly: 0, solarAnomaly: 0 }).percent, 0);
  assert.equal(nurulHilalAdDurrul({ elongation: 180, lunarAnomaly: 0, solarAnomaly: 0 }).percent, 100);
  for (const args of [{}, {elongation:-1,lunarAnomaly:0,solarAnomaly:0}, {elongation:181,lunarAnomaly:0,solarAnomaly:0}, {elongation:2,lunarAnomaly:361,solarAnomaly:0}, {elongation:2,lunarAnomaly:0,solarAnomaly:NaN}]) assert.throws(() => nurulHilalAdDurrul(args), RangeError);
});
