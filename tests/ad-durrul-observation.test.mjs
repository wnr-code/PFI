import test from 'node:test';
import assert from 'node:assert/strict';
import { pilihPengamatanKitab } from '../src/lib/adDurrulObservation.js';
import { dataGerakKitab } from '../src/lib/adDurrulMotion.js';

const examples=[
 {input:{year:1434,month:8,latitude:-7.2,longitude:113.25,elevation:5,zone:7},day:29,date:'2013-07-08',lmt:'17:57:07',a:195.9644},
 {input:{year:1434,month:9,latitude:-(8+39/60+26.52/3600),longitude:114+21/60+41.1/3600,elevation:2,zone:7},day:30,date:'2013-08-07',lmt:'17:59:14',a:227.8929},
 {input:{year:1434,month:2,latitude:49.25,longitude:-(123+10/60),elevation:0,zone:-8},day:28,date:'2013-01-11',lmt:'16:23:01',a:38.1218},
];
for(const x of examples) test(`selects book observation ${x.date}`,()=>{
  const result=pilihPengamatanKitab(x.input);
  assert.equal(result.conjunctionLocalDate,x.date);
  assert.equal(result.conjunctionDay,x.day);
  assert.equal(result.observationDay,x.day);
  assert.equal(result.observationDate,x.date);
  assert.equal(result.sunset.lmt.time,x.lmt);
  assert.equal(result.motion.result.A,x.a);
  assert.ok(result.sameDayDifferenceSeconds>600);
  assert.ok(Date.parse(result.sunsetUtc)>Date.parse(result.conjunction.utc));
  assert.equal(result.candidates.filter(c=>c.h===result.weekday).length,1);
});

test('after-sunset conjunction selects next day and supports table day 31',()=>{
  const input={year:1448,month:11,latitude:-7.2,longitude:113.25,elevation:5,zone:7};
  const r=pilihPengamatanKitab(input);
  assert.equal(r.conjunctionLocalDate,'2027-05-06');
  assert.equal(r.conjunctionDay,30);
  assert.equal(r.observationDate,'2027-05-07');
  assert.equal(r.observationDay,31);
  assert.ok(r.sameDayDifferenceSeconds < -600);
  assert.equal(r.motion.rows.find(row=>row.kind==='next-day').index,1);
  const day30=dataGerakKitab({...input,day:30,hour:0,minute:0,second:0}).result;
  const day31=dataGerakKitab({...input,day:31,hour:0,minute:0,second:0}).result;
  assert.equal(day31.alamah,day30.alamah+1);
  assert.equal(day31.h,day30.h%7+1);
  assert.equal(day31.p,day30.p%5+1);
});

test('rejects uncertain boundary, historical calendar and polar cases',()=>{
  const base={year:1416,month:10,latitude:-7.2,longitude:113.25,elevation:5,zone:7};
  assert.throws(()=>pilihPengamatanKitab(base),/kurang dari 10 menit/);
  assert.throws(()=>pilihPengamatanKitab({...base,year:-52,month:2}),/kalender historis/);
  assert.throws(()=>pilihPengamatanKitab({...base,year:1434,month:8,latitude:89}),/Ghurub tidak terjadi/);
  assert.throws(()=>pilihPengamatanKitab({...base,year:1434,month:8,zone:14,longitude:-180}),/perbedaan hari/i);
});
