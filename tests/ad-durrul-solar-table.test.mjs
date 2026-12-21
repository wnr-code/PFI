import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import historical from '../src/lib/data/ad-durrul-solar-eclipses-historical.json' with {type:'json'};
import {puncakGerhanaMatahariKitab as peak} from '../src/lib/adDurrulSolarPeak.js';

test('solar element table is ordered, bounded and records source pages', () => {
  assert.equal(data.items.length,1375);
  assert.equal(data.items[0].dateTD,'1981-02-04');
  assert.equal(data.items.at(-1).dateTD,'2562-10-29');
  assert.equal(new Set(data.items.map(x=>x.dateTD)).size,1375);
  for (let i=0;i<data.items.length;i++) {
    const row=data.items[i];
    if(i) assert.ok(data.items[i-1].dateTD<row.dateTD);
    assert.ok(row.printedPage>=260&&row.printedPage<=314);
    assert.ok(row.TD>=0&&row.TD<=24);
    assert.ok(['t','r','p','rt'].includes(row.kind));
    for(const key of ['A0','B0','d0','W0','R0','S0','Z0','A1','B1','d1','W1','R1','S1','Z1']) assert.ok(Number.isFinite(row[key]), `${row.dateTD} ${key}`);
  }
});
test('six published examples have the correct element rows and peak times', () => {
  for(const [date,deltaT,time] of [['2016-03-09',69.6,'01:57:08.99'],['2016-09-01',69.8,'09:06:51.75'],['2023-04-20',73.5,'04:16:41.79'],['2043-04-09',87.3,'18:56:21.32'],['2014-04-29',68.7,'06:03:23.70'],['2018-02-15',70.6,'20:51:22.40']]) {
    const row=data.items.find(item=>item.dateTD===date);assert.ok(row,date);
    assert.equal(peak({...row,deltaT}).time,time,date);
  }
});
test('published hour 24 is preserved as next day if there is no correction',()=>{
  const row=data.items.find(item=>item.dateTD==='1991-01-15');assert.equal(row.TD,24);
  const r=peak({...row,A0:0,B0:0,deltaT:0});assert.equal(r.time,'00:00:00.00');assert.equal(r.dayOffset,1);
});

test('historical printed rows retain dates without asserting a calendar convention', () => {
  assert.equal(historical.items.length,50);
  assert.equal(historical.items[0].dateTD,'0621-08-23');
  assert.equal(historical.items.at(-1).dateTD,'0640-08-22');
  assert.deepEqual(historical.items.filter(x=>x.printedPage===258).length,25);
  assert.equal(historical.items.filter(x=>x.printedPage===259).length,25);
  for (let i=0;i<historical.items.length;i++) {
    const row=historical.items[i];
    if(i) assert.ok(historical.items[i-1].dateTD<row.dateTD);
    assert.ok(row.TD>=0&&row.TD<=24);
    for(const key of ['A0','B0','d0','W0','R0','S0','Z0','A1','B1','d1','W1','R1','S1','Z1']) assert.ok(Number.isFinite(row[key]));
  }
  assert.equal(historical.items[0].A0,0.07030);
  assert.equal(historical.items[0].B1,-0.15543);
});
