import test from 'node:test';
import assert from 'node:assert/strict';
import { ijtimaAdDurrul, interpolateTadil } from '../src/lib/adDurrul.js';
import tables from '../src/lib/data/ad-durrul-ijtima.json' with { type: 'json' };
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
