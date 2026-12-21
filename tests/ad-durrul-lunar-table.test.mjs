import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/lib/data/ad-durrul-lunar-eclipses.json' with {type:'json'};
import {puncakGerhanaBulanKitab as peak} from '../src/lib/adDurrulLunarPeak.js';

test('lunar table preserves printed rows, pages and elements',()=>{
 const rows=data.items;
 assert.equal(rows.length,873); assert.equal(rows[0].dateTD,'0621-08-08'); assert.equal(rows.at(-1).dateTD,'2368-09-27');
 assert.equal(rows.filter(x=>x.dateTD<'1000').length,28);
 assert.equal(new Set(rows.map(x=>x.dateTD)).size,rows.length);
 for(let i=0;i<rows.length;i++) {
  const r=rows[i]; if(i) assert.ok(rows[i-1].dateTD<r.dateTD);
  assert.ok(r.printedPage>=316&&r.printedPage<=350); assert.ok(r.TD>=0&&r.TD<=24); assert.ok(['N','P','T'].includes(r.kind));
  for(const k of ['x0','y0','L10','L20','L30','Sc0','M0','dm0','x1','y1','L11','L21','L31','Sc1','M1','dm1']) assert.ok(Number.isFinite(r[k]),`${r.dateTD} ${k}`);
 }
 const short=rows.find(r=>r.dateTD==='2175-03-07');assert.equal(short.x0,-1489.642);assert.equal(short.L10,5154.056);assert.equal(short.M0,207.71);
});
test('three examples reproduce book peak from transcribed rows',()=>{
 for(const [date,deltaT,time,kind] of [['2015-04-04',69.1,'12:00:13.24','total'],['2017-08-07',70.3,'18:20:37.09','partial'],['2016-03-23',69.6,'11:47:10.52','penumbral']]) {
  const row=data.items.find(x=>x.dateTD===date); assert.ok(row); const r=peak({...row,deltaT});assert.equal(r.time,time);assert.equal(r.kind,kind);
 }
});
test('unusually large printed corrections are retained for review',()=>{
 const unusual=data.items.map(row=>[row,peak({...row,deltaT:0})]).filter(([,r])=>Math.abs(r.T)>1).map(([r])=>r.dateTD);
 assert.deepEqual(unusual,['0624-01-11','0624-07-06']);
 const row=data.items.find(x=>x.dateTD==='2013-10-18'); assert.equal(row.TD,24);
 assert.equal(peak({...row,x0:0,y0:0,deltaT:0}).dayOffset,1);
});
