import test from 'node:test';import assert from 'node:assert/strict';
import data from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {kontakGlobalMatahariKitab as calc} from '../src/lib/adDurrulSolarContacts.js';
const samples=[
 ['2016-03-09',69.6,false,'00:16:38.93','03:37:39.05','00:16:40.63','03:37:37.35'],
 ['2016-09-01',69.8,false,'07:19:03.31','10:54:40.20','07:19:10.01','10:54:33.50'],
 ['2023-04-20',73.5,true,'02:36:33.71','05:56:49.88','02:36:52.69','05:56:30.89'],
];
const secs=t=>Number(t.slice(0,2))*3600+Number(t.slice(3,5))*60+Number(t.slice(6));
for(const [date,deltaT,hybrid,u1,u2,s1,s2] of samples)test(`conditional global contacts ${date}`,()=>{
 const r=calc({...data.items.find(x=>x.dateTD===date),deltaT},hybrid);
 for(const [v,expected] of [[r.umbra.start,u1],[r.umbra.end,u2],[r.central.start,s1],[r.central.end,s2]])assert.ok(Math.abs(secs(v.time)-secs(expected))<=.02,`${v.time} != ${expected}`);
});
test('explicit assumption and boundary handling required',()=>{
 const input={...data.items.find(x=>x.dateTD==='2016-03-09'),deltaT:69.6};
 assert.throws(()=>calc(input),/asumsi/);assert.throws(()=>calc({...input,d0:undefined},false),/Isi/);
 assert.equal(calc({...input,S0:0},false).umbra,null);
});
