import test from 'node:test';import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {kontakLokalMatahariKitab as calc} from '../src/lib/adDurrulSolarLocal.js';
const row=date=>table.items.find(x=>x.dateTD===date),seconds=t=>Number(t.slice(0,2))*3600+Number(t.slice(3,5))*60+Number(t.slice(6));
const nearTime=(a,b)=>assert.ok(Math.abs(seconds(a)-seconds(b))<=.03,`${a} vs ${b}`);
const examples=[
 {date:'2016-03-09',deltaT:69.6,latitude:-(2+55/60),longitude:104.75,P1:-.05054673,P2:.998704586,start:'23:20:28.30',end:'01:31:24.52',centralStart:'00:20:43.65',centralEnd:'00:22:41.43'},
 {date:'2016-03-09',deltaT:69.6,latitude:-7.2,longitude:113.25,P1:-.124498,P2:.992146,start:'23:21:32.36',end:'01:40:30.25'},
 {date:'2019-12-26',deltaT:71.6,latitude:1+8/60,longitude:104+2/60,P1:.019650666,P2:.99979,start:'03:27:37.08',end:'07:18:53.39',centralStart:'05:22:49.77',centralEnd:'05:25:52.51'},
];
for(const e of examples)test(`book local contacts ${e.date} ${e.longitude}`,()=>{
 const r=calc({...row(e.date),...e});assert.ok(r.partial);nearTime(r.partial.start.time,e.start);nearTime(r.partial.end.time,e.end);
 if(e.longitude===104.75){assert.ok(Math.abs(r.partial.start.altitude-(2+26/60+18.91/3600))<.00003);assert.ok(Math.abs(r.central.start.azimuth-(93+42/60+15.15/3600))<.00003);}
 if(e.centralStart){assert.ok(r.central);nearTime(r.central.start.time,e.centralStart);nearTime(r.central.end.time,e.centralEnd);}else assert.equal(r.central,null);
});
test('rejects invalid input and preserves UT day rollover',()=>{
 const e=examples[0],input={...row(e.date),...e};const r=calc(input);assert.equal(r.partial.start.dayOffset,-1);assert.equal(r.partial.end.dayOffset,0);
 assert.throws(()=>calc({...input,P1:2}),/tidak valid/);
});

test('exact geographic pole retains local solar contacts but not arbitrary azimuth',()=>{
 const input={...table.items.find(r=>r.dateTD==='2021-12-04'),deltaT:70,latitude:-90,longitude:0,P1:-.9966472,P2:0};
 const a=calc(input),b= calc({...input,longitude:90});
 assert.ok(a.partial);assert.equal(a.peak.azimuth,null);
 assert.equal(a.partial.start.azimuth,null);assert.equal(a.partial.end.azimuth,null);
 assert.ok(Number.isFinite(a.peak.altitude));
 assert.ok(Math.abs(a.peak.altitude-b.peak.altitude)<1e-10);
 assert.ok(Number.isFinite( calc({...input,latitude:-89.9999}).peak.azimuth));
});
