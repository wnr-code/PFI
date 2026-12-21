import test from 'node:test';
import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-lunar-eclipses.json' with {type:'json'};
import {kontakGerhanaBulanKitab as calculate} from '../src/lib/adDurrulLunarContacts.js';
const row=date=>table.items.find(r=>r.dateTD===date);
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
test('2015 total reproduces printed Surabaya timings and angles pp. 208–211',()=>{
 const r=calculate({...row('2015-04-04'),deltaT:69.1,latitude:-7.25,longitude:112.75});
 close(r.L3,1458.177511);close(r.delta,-1456.669952);close(r.H,291.9199004);close(r.groups.penumbra.halfDuration,2.980212076);close(r.groups.umbra.halfDuration,1.742150554);close(r.groups.total.halfDuration,.039935991);
 close(r.groups.penumbra.start.offsetHours+r.peak.utHours,9+1/60+24.48/3600,.02/3600);close(r.groups.total.start.offsetHours+r.peak.utHours,11+57/60+49.47/3600,.02/3600);close(r.groups.total.end.offsetHours+r.peak.utHours,12+2/60+37.01/3600,.02/3600);
 close(r.midpoint.altitude,22+21/60+26.32/3600,0.00001);close(r.midpoint.azimuth,92+45/60+35.16/3600,0.00001);
 close(r.groups.penumbra.start.altitude,-(20+33/60+36.03/3600),0.00001);
});
test('2017 partial and 2016 penumbral phases match source examples',()=>{
 const partial=calculate({...row('2017-08-07'),deltaT:70.3,latitude:-7.2,longitude:113.25});
 close(partial.groups.penumbra.halfDuration,2.509963527);close(partial.groups.umbra.halfDuration,.961588283);assert.equal(partial.groups.total,null);close(partial.groups.umbra.start.offsetHours+partial.peak.utHours,17+22/60+55.37/3600,.02/3600);
 const penumbral=calculate({...row('2016-03-23'),deltaT:69.6,latitude:-6.2,longitude:106.8});
 close(penumbral.groups.penumbra.halfDuration,2.128211273);assert.equal(penumbral.groups.umbra,null);assert.equal(penumbral.groups.total,null);
});
test('contact computation rejects invalid data and preserves day offset',()=>{
 const base={...row('2015-04-04'),deltaT:69.1,latitude:-7.25,longitude:112.75};
 assert.throws(()=>calculate({...base,L30:-1,L31:0}),/radius/);assert.throws(()=>calculate({...base,latitude:91}),/koordinat/);
 const r=calculate({...base,TD:0});assert.equal(r.groups.penumbra.start.dayOffset,-1);assert.equal(r.groups.penumbra.end.dayOffset,0);
});


test('rejects a total-contact radius inconsistent with umbral magnitude',()=>{
 const base={...row('2015-04-04'),deltaT:69.1,latitude:-7.25,longitude:112.75};
 // Still inside 0..L2, but would give a contradictory duration for totality.
 assert.throws(()=>calculate({...base,L30:base.L30-10}),/L3 tidak konsisten/);
 assert.throws(()=>calculate({...base,L31:base.L31+1}),/L3 tidak konsisten/);
 // Three-decimal rounding of each source coefficient is allowed.
 const rounded=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,typeof v==='number'?Number(v.toFixed(3)):v]));
 assert.equal(calculate(rounded).peak.kind,'total');
});

test('all transcribed lunar rows satisfy radius relation within rounding tolerance',()=>{
 for(const r of table.items){
  const T=-(r.x0*r.x1+r.y0*r.y1)/(r.x1*r.x1+r.y1*r.y1);
  const mismatch=(r.L30+r.L31*T)-(r.L20+r.L21*T-2*(r.Sc0+r.Sc1*T));
  assert.ok(Math.abs(mismatch)<=0.0021*(1+Math.abs(T)),r.dateTD);
 }
});


test('rejects contradictory magnitude and contact totality near a rounded boundary',()=>{
 const base={...row('2015-04-04'),deltaT:69.1,latitude:-7.25,longitude:112.75};
 const normal=calculate(base),T=normal.peak.T,m=normal.peak.m,L2=normal.peak.L2;
 for(const sign of [1,-1]) {
  // Both rows pass the coefficient-rounding tolerance, but their nominal
  // magnitude and L3 give opposite answers on whether totality is possible.
  const diff=sign*.0005;
  const Sc0=(L2-(m+diff))/2-base.Sc1*T;
  const L30=m-diff-base.L31*T;
  assert.throws(()=>calculate({...base,Sc0,L30}),/Jenis magnitudo dan batas kontak total bertentangan/);
 }
});

test('all printed lunar classifications and contact nesting agree with source formulas',()=>{
 const counts={N:0,P:0,T:0};
 const expected={N:'penumbral',P:'partial',T:'total'};
 for(const row of table.items){
  // ΔT here is an arbitrary test input. Type and relative durations are
  // invariant under it; this does not assert historical ΔT or calendar.
  const result=calculate({...row,deltaT:0,latitude:-7.25,longitude:112.75});
  assert.equal(result.peak.kind,expected[row.kind],row.dateTD);counts[row.kind]++;
  assert.ok(Math.abs(result.peak.m-Math.abs(result.delta))<1e-7,row.dateTD);
  const g=result.groups;assert.ok(g.penumbra,row.dateTD);
  assert.equal(Boolean(g.umbra),row.kind!=='N',row.dateTD);
  assert.equal(Boolean(g.total),row.kind==='T',row.dateTD);
  if(g.umbra)assert.ok(g.penumbra.halfDuration>g.umbra.halfDuration,row.dateTD);
  if(g.total)assert.ok(g.umbra.halfDuration>g.total.halfDuration,row.dateTD);
  for(const phase of Object.values(g).filter(Boolean)){
   assert.ok(phase.start.offsetHours<0&&phase.end.offsetHours>0,row.dateTD);
   assert.ok(Math.abs(phase.start.offsetHours+phase.end.offsetHours)<1e-10,row.dateTD);
  }
 }
 assert.deepEqual(counts,{N:321,P:305,T:247});
});

test('geographic poles retain geometric heights but no unique azimuth',()=>{
 for(const latitude of [-90,90]){
  const input={...row('2015-04-04'),deltaT:69.1,latitude,longitude:0};
  const a=calculate(input),b=calculate({...input,longitude:90});
  for(const p of [a.midpoint,...Object.values(a.groups).filter(Boolean).flatMap(g=>[g.start,g.end])]){
   assert.equal(p.azimuth,null); assert.ok(Number.isFinite(p.altitude));
  }
  assert.ok(Math.abs(a.midpoint.altitude-b.midpoint.altitude)<1e-10);
  assert.ok(Number.isFinite(calculate({...input,latitude:latitude*.999999}).midpoint.azimuth));
 }
});
