import test from 'node:test';
import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {batasJalurSentralKitab as limits} from '../src/lib/adDurrulSolarPath.js';
const dms=(d,m,s)=>(Math.abs(d)+m/60+s/3600)*Math.sign(d);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00007,`${a} vs ${b}`);
const samples=[
 {date:'2016-03-09',dt:69.6,ut:1/3,points:[[-2,18,3.79,101,17,11.7],[-3,12,35.28,101,6,23.39],[27,49,12.41,108,48,29.1],[-33,55,35.67,94,6,49.35]]},
 {date:'2016-09-01',dt:69.8,ut:8.5,points:[[-5,27,15.55,28,25,56.28],[-6,19,41.74,28,23,32.3],[24,28,0.24,15,32,26.15],[-45,6,40.7,1,45,0.76]]},
 {date:'2023-04-20',dt:73.5,ut:3+50/60,points:[[-16,6,1.94,119,27,19.9],[-16,29,51.91,119,26,59.6],[12,15,48.2,134,25,34.8],[-61,0,36.8,147,20,34.6]]},
];
for(const sample of samples)test(`boundary points reproduce book example ${sample.date}`,()=>{
 const input={...table.items.find(x=>x.dateTD===sample.date),deltaT:sample.dt,utHours:sample.ut};const r=limits(input);
 const calculated=[r.central.north,r.central.south,r.penumbra.north,r.penumbra.south];
 calculated.forEach((point,i)=>{assert.ok(point);const [a,b,c,d,e,f]=sample.points[i];close(point.latitude,dms(a,b,c));close(point.longitude,dms(d,e,f));});
});
test('outside a shadow boundary yields null, without clamping into a false point',()=>{
 const row=table.items.find(x=>x.dateTD==='2016-03-09');
 const r=limits({...row,deltaT:69.6,utHours:1/3,R0:3});
 assert.equal(r.penumbra.north,null);assert.equal(r.penumbra.south,null);assert.ok(r.central.north);
});

test('preserves source branch names when the northern branch has lower latitude',()=>{
 const row=table.items.find(x=>x.dateTD==='2021-12-04');
 const result=limits({...row,deltaT:70,utHours:row.TD});
 assert.ok(result.central.north && result.central.south);
 assert.ok(result.central.north.latitude < result.central.south.latitude);
 // Do not relabel or sort: these are the printed formula branches and the
 // longitudes differ, so latitude alone does not establish path orientation.
 close(result.central.north.latitude,-78.70445149633731);
 close(result.central.south.latitude,-70.76980872141537);
 assert.notEqual(result.central.north.longitude,result.central.south.longitude);
});
