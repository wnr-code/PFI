import test from 'node:test';
import assert from 'node:assert/strict';
import {Observer,SearchLocalSolarEclipse} from 'astronomy-engine';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {koefisienLokasiKitab} from '../src/lib/adDurrulSiteCoefficients.js';
import {kontakLokalMatahariKitab} from '../src/lib/adDurrulSolarLocal.js';
// Cross-model functional sanity checks, NOT independent observational validation.
// Restrict to modern dates: book UT is approximated as UTC here for comparison.
const cases=[
 {date:'2016-03-09',deltaT:69.6,latitude:-(2+55/60),longitude:104.75,elevation:8,lower:2,upper:3,p1Lower:.03467,p1Upper:.05199,p2Lower:.99940,p2Upper:.99864,kind:'total'},
 {date:'2016-03-09',deltaT:69.6,latitude:-7.2,longitude:113.25,elevation:0,lower:7,upper:8,p1Lower:.12106,p1Upper:.13825,p2Lower:.99260,p2Upper:.99033,kind:'partial'},
 {date:'2019-12-26',deltaT:71.6,latitude:1+8/60,longitude:104+2/60,elevation:0,lower:1,upper:2,p1Lower:.01734,p1Upper:.03467,p2Lower:.99985,p2Upper:.99940,kind:'annular'},
];
for(const c of cases)test(`book chain vs modern library: ${c.date} ${c.longitude}`,()=>{
 const row=table.items.find(r=>r.dateTD===c.date),coeff=koefisienLokasiKitab(c);
 const result=kontakLokalMatahariKitab({...row,...c,P1:coeff.p1,P2:coeff.p2});
 const epoch=Date.parse(`${c.date}T00:00:00Z`);
 const reference=SearchLocalSolarEclipse(new Date(epoch-86400000),new Observer(c.latitude,c.longitude,c.elevation));
 assert.equal(reference.kind,c.kind);assert.ok(result.partial);
 const ms=v=>{const [h,m,s]=v.time.split(':').map(Number);return epoch+((v.dayOffset*24+h)*3600+m*60+s)*1000;};
 for(const [actual,ref] of [[result.peak,reference.peak],[result.partial.start,reference.partial_begin],[result.partial.end,reference.partial_end]]){
  assert.ok(Math.abs(ms(actual)-ref.time.date.getTime())<120000,`difference > 2 min: ${actual.time} vs ${ref.time.date.toISOString()}`);
 }
 assert.equal(Boolean(result.central),Boolean(reference.total_begin));
 if(result.central){
  assert.ok(Math.abs(ms(result.central.start)-reference.total_begin.time.date.getTime())<120000);
  assert.ok(Math.abs(ms(result.central.end)-reference.total_end.time.date.getTime())<120000);
 }
});
