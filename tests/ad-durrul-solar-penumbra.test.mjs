import test from 'node:test';import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {penumbraGlobalKitab as calc} from '../src/lib/adDurrulSolarPenumbral.js';
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
const sec=(h,m,s)=>h+m/60+s/3600;
const examples=[
 {date:'2016-03-09',dt:69.6,psi:-9.784070648,tp:2.63056521,start:sec(23,19,18.95)-24,end:sec(4,34,59.02)},
 {date:'2016-09-01',dt:69.8,psi:12.36819178,tp:2.896821228,start:sec(6,13,3.2),end:sec(12,0,40.32)},
 {date:'2023-04-20',dt:73.5,psi:14.83342778,tp:2.709351158,start:sec(1,34,8.13),end:sec(6,59,15.46)},
];
for(const e of examples)test(`printed penumbral timing ${e.date}`,()=>{
 const r=calc({...table.items.find(x=>x.dateTD===e.date),deltaT:e.dt});close(r.psi,e.psi,1e-6);close(r.tp,e.tp,1e-7);
 const h=offset=>offset.dayOffset*24+Number(offset.time.slice(0,2))+Number(offset.time.slice(3,5))/60+Number(offset.time.slice(6))/3600;
 close(h(r.start),e.start,.02/3600);close(h(r.end),e.end,.02/3600);
 if(e.date==='2016-03-09'){close(r.start.latitude,-(7+38/60+1.11/3600),.00007);close(r.start.longitude,102+12/60+58.6/3600,.00007);close(r.end.latitude,27+12/60+13/3600,.0003);close(r.end.longitude,-(158+21/60+45/3600),.0003);}
});
test('undefined and nonintersection cases are rejected',()=>{
 const b={...table.items.find(x=>x.dateTD==='2016-03-09'),deltaT:69.6};
 assert.throws(()=>calc({...b,d0:undefined}),/Isi/);assert.throws(()=>calc({...b,B0:10}),/berpotongan/);
});
