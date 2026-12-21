import test from 'node:test';
import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {titikJalurSentralKitab as path} from '../src/lib/adDurrulSolarPath.js';
import {Observer, Equator, Horizon} from 'astronomy-engine';
const close=(a,b,t=0.00005)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const examples=[
 ['2016-03-09',69.6,1/3,-(2+47/60+42.87/3600),101+43/60+34.9/3600,14+32/60+34.33/3600,93+49/60+47.39/3600],
 ['2016-09-01',69.8,8.5,-(5+53/60+0.64/3600),28+32/60+16.49/3600,62+36/60+6.14/3600,59+38/60+4.8/3600],
 ['2023-04-20',73.5,3+50/60,-(16+17/60+52.71/3600),119+32/60+53.3/3600,62+11/60+25.66/3600,5+3/60+15.66/3600],
];
for(const [date,deltaT,utHours,lat,lon,alt,az] of examples) test(`central point reproduces printed example ${date}`,()=>{
 const row=table.items.find(r=>r.dateTD===date);assert.ok(row);const r=path({...row,deltaT,utHours});
 close(r.latitude,lat);close(r.longitude,lon);close(r.altitude,alt);close(r.azimuth,az);
});
test('rejects extrapolation, nonintersection, and invalid data',()=>{
 const row=table.items.find(r=>r.dateTD==='2016-03-09'),base={...row,deltaT:69.6,utHours:1/3};
 assert.throws(()=>path({...base,utHours:20}),/ekstrapolasi/);
 assert.throws(()=>path({...base,A0:5,A1:0}),/tidak memotong/);
 assert.throws(()=>path({...base,utHours:NaN}),/valid/);
});

// Cross-model diagnostic, not an observational validation: UT≈UTC, sea level,
// no refraction. Printed values above remain unchanged and tested separately.
test('exposes source and theta-consistent altitude separately',()=>{
 for(const [date,deltaT,utHours] of examples){
  const row=table.items.find(r=>r.dateTD===date),r=path({...row,deltaT,utHours});
  const instant=new Date(Date.parse(`${date}T00:00:00Z`)+utHours*3600000);
  const observer=new Observer(r.latitude,r.longitude,0);
  const eq=Equator('Sun',instant,observer,true,true);
  const alt=Horizon(instant,observer,eq.ra,eq.dec).altitude;
  assert.ok(Math.abs(r.thetaConsistent.altitude-alt)<0.02);
  assert.ok(Math.abs(r.altitude-r.thetaConsistent.altitude)>0.01);
 }
 const row=table.items.find(r=>r.dateTD==='2016-03-09');
 const zero=path({...row,deltaT:0,utHours:1/3});
 close(zero.altitude,zero.thetaConsistent.altitude,1e-9);
});
