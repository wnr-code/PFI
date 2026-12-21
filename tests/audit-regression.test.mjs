import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { calculateHisab, qibla, hijri, isoDay, clock, SITES, localTime } from '../src/lib/astro.js';

const tasik = SITES[0];
test('rejects mismatched date, month, year and non-first Umm al-Qura date', () => {
  assert.deepEqual(hijri(localTime('2026-12-10','12:00',tasik),tasik), {day:1,month:7,year:1448});
  assert.throws(() => calculateHisab({start:'2026-12-10',day:1,month:8,year:1448},tasik), /tidak cocok/);
  assert.throws(() => calculateHisab({start:'2026-12-10',day:1,month:7,year:1447},tasik), /tidak cocok/);
  assert.throws(() => calculateHisab({start:'2026-12-11',day:1,month:7,year:1448},tasik), /tidak cocok/);
  assert.doesNotThrow(() => calculateHisab({start:'2026-12-10',day:1,month:7,year:1448},tasik));
});
test('Umm al-Qura year rollover keeps both models in the same named period', () => {
  const r=calculateHisab({start:'2026-06-16',day:1,month:1,year:1448},tasik);
  assert.equal(r.models.adDurrul.ijtima.year,1447);
  assert.equal(r.models.adDurrul.ijtima.month,12);
  assert.ok(Math.abs(Date.parse(r.conj)-Date.parse(r.models.adDurrul.ijtima.utc)) < 86400000);
});
test('unsupported Intl calendar is rejected, never relabelled Gregorian', () => {
  const source = `
    const Real = Intl.DateTimeFormat;
    Intl.DateTimeFormat = function(locale, options) { if (String(locale).includes('islamic-umalqura')) return new Real('en',options); return new Real(locale,options); };
    const {hijri, hijriText, periods, agenda, SITES} = await import('./src/lib/astro.js');
    const d = new Date('2026-12-10T05:00:00Z');
    try { hijri(d,SITES[0]); process.exit(2); } catch(e) { if (!e.message.includes('tidak didukung')) throw e; }
    try { periods(d,SITES[0]); process.exit(3); } catch(e) { if (!e.message.includes('tidak didukung')) throw e; }
    if (!hijriText(d,SITES[0]).includes('tidak tersedia')) process.exit(4);
    if (!agenda(d,SITES[0]).some(e => e.title.includes('tidak tersedia'))) process.exit(5);
  `;
  const child=spawnSync(process.execPath,['--input-type=module','-e',source],{cwd:process.cwd(),encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
});
test('qibla singularities have no bearing; nearby directions remain finite', () => {
  for (const site of [{lat:21.4225,lon:39.8262},{lat:-21.4225,lon:-140.1738}]) {
    assert.equal(qibla(site).angle,null);
    assert.ok(Number.isFinite(qibla(site).km));
    assert.ok(Number.isFinite(qibla({...site,lon:site.lon+0.001}).angle));
  }
  assert.ok(qibla(tasik).angle > 290 && qibla(tasik).angle < 300);
});
test('location date and clock use its fixed offset at midnight', () => {
  const instant=new Date('2026-12-31T17:30:00Z');
  assert.equal(isoDay(instant,{offset:7}),'2027-01-01');
  assert.equal(clock(instant,{offset:7}),'00:30');
  assert.equal(isoDay(instant,{offset:0}),'2026-12-31');
});

test('high-latitude missing solar events remain unavailable, not fabricated', async () => {
  const {prayers} = await import('../src/lib/astro.js');
  const place = {lat:69.65,lon:18.96,elev:0,offset:1};
  const times = Object.fromEntries(prayers('2026-06-21',place).map(([name,,value])=>[name,value]));
  assert.equal(times.Subuh, undefined);
  assert.equal(times.Terbit, undefined);
  assert.equal(times.Magrib, undefined);
  assert.equal(times.Isya, undefined);
  assert.ok(times.Zuhur instanceof Date);
});

test('qibla uses great-circle direction on a spherical Earth', () => {
  const target = {lat:21.4225,lon:39.8262};
  const south = qibla({...target,lat:20});
  assert.ok(Math.abs(south.angle) < 1e-10);
  assert.ok(Math.abs(south.km - 6371 * (1.4225 * Math.PI / 180)) < 1e-8);
  const north = qibla({...target,lat:23});
  assert.ok(Math.abs(north.angle - 180) < 1e-10);
});


test('qibla at a geographic pole has no unique north-referenced bearing',()=>{
 for(const lat of [-90,90]){
  const a=qibla({lat,lon:-180}),b=qibla({lat,lon:110});
  assert.equal(a.angle,null);assert.equal(b.angle,null);assert.equal(a.reason,'geographic-pole');
  assert.ok(Math.abs(a.km-b.km)<1e-8);
  const expected=6371*Math.abs(lat-21.4225)*Math.PI/180;
  assert.ok(Math.abs(a.km-expected)<1e-8);
  assert.ok(Number.isFinite(qibla({lat:lat>0?89.999:-89.999,lon:110}).angle));
 }
 for(const bad of [{lat:91,lon:0},{lat:0,lon:181},{lat:NaN,lon:0},null])assert.throws(()=>qibla(bad),RangeError);
});
