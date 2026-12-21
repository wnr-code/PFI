import test from 'node:test';
import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {ukuranJalurSentralKitab as size} from '../src/lib/adDurrulSolarPath.js';
const close=(a,b,t)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
const examples=[
 ['2016-03-09',69.6,1/3,.246182275,.537825794,-.00826928,.509913349,116.76,109.2956161,1.031230963],
 ['2016-09-01',69.8,8.5,.885934674,.553775254,.007602973,.297546908,183.98,105.11782,.972913188],
 ['2023-04-20',73.5,3+50/60,.884883349,.542679204,-.003443097406,.346886105,71.47,45.9737068,1.012770278],
];
for (const [date,deltaT,utHours,zeta,L1,L2,n,seconds,width,mag] of examples) test(`printed central-axis size ${date}`,()=>{
 const r=size({...table.items.find(row=>row.dateTD===date),deltaT,utHours});
 close(r.zeta,zeta,1e-7);close(r.L1,L1,1e-7);close(r.L2,L2,1e-7);close(r.n,n,1e-7);close(r.durationHours*3600,seconds,.02);close(r.widthKm,width,.002);close(r.magnitude,mag,1e-6);
});
test('rejects missing elements, physically invalid values and intersection failures',()=>{
 const base={...table.items.find(row=>row.dateTD==='2016-03-09'),deltaT:69.6,utHours:1/3};
 assert.throws(()=>size({...base,Z0:undefined}),/valid/);assert.throws(()=>size({...base,Z1:-1}),/valid/);
 assert.throws(()=>size({...base,A0:5,A1:0}),/tidak memotong/);
 assert.throws(()=>size({...base,S0:0,S1:0,Z1:0}),/batas/);
});
