import test from 'node:test';import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import {puncakLokalMatahariKitab as calc,jenisLokalMatahariKitab as classify} from '../src/lib/adDurrulSolarLocal.js';
const row=date=>table.items.find(x=>x.dateTD===date);
const close=(a,b,t)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const examples=[
 {date:'2016-03-09',deltaT:69.6,latitude:-(2+55/60),longitude:104.75,P1:-.05054673,P2:.998704586,tk:-1.618849548,time:'00:21:42.54',alt:17+42/60+1.12/3600,az:93+41/60+48.24/3600,mag:1.011058509,kind:'total'},
 {date:'2016-03-09',deltaT:69.6,latitude:-7.2,longitude:113.25,P1:-.124498,P2:.992146,tk:-1.54102899,time:'00:26:22.70',alt:27+30/60+42.47/3600,az:91+13/60+50.09/3600,mag:.860606969,kind:'partial'},
 {date:'2019-12-26',deltaT:71.6,latitude:1+8/60,longitude:104+2/60,P1:.019650666,P2:.99979,tk:.425762099,time:'05:24:21.14',alt:65+18.56/3600,az:191+2/60+14.29/3600,mag:.976599877,kind:'annular'},
];
for(const e of examples)test(`reproduces book local peak ${e.date} ${e.longitude}`,()=>{
 const r=calc({...row(e.date),...e});close(r.tk,e.tk,1e-7);assert.equal(r.time,e.time);close(r.altitude,e.alt,.00002);close(r.azimuth,e.az,.00002);close(r.magnitude,e.mag,1e-7);assert.equal(r.kind,e.kind);
});
test('rejects invalid coefficients and unbounded geometry',()=>{
 const e=examples[0],b={...row(e.date),...e};assert.throws(()=>calc({...b,P2:-1}),/tidak valid/);assert.throws(()=>calc({...b,P1:.05}),/Tanda P′1/);assert.throws(()=>calc({...b,latitude:0,P1:.05}),/khatulistiwa/);assert.throws(()=>calc({...b,latitude:91}),/tidak valid/);assert.throws(()=>calc({...b,A1:0,B1:0,W1:0,d1:0}),/terlalu kecil/);
});

test('local classification follows strict book inequalities and leaves equality undecided',()=>{
 assert.equal(classify(-.1,1,.1),'none');
 assert.equal(classify(.5,.2,.1),'partial');
 assert.equal(classify(1.1,.01,-.1),'total');
 assert.equal(classify(.9,.01,.1),'annular');
 assert.equal(classify(0,.1,.1),null);
 assert.equal(classify(.5,.1,.1),null);
 assert.equal(classify(.5,0,0),null);
 assert.throws(()=>classify(NaN,0,0),/tidak valid/);
});

test('local shadow velocity agrees with a numerical derivative in hours',()=>{
 const radians=Math.PI/180, sin=x=>Math.sin(x*radians), cos=x=>Math.cos(x*radians);
 for(const e of examples){
  const input={...row(e.date),...e}, result=calc(input);
  // Direct finite differences without reusing a/b; tolerance permits the
  // book's rounded 0.01745329 rather than exact π/180.
  function uv(t){
   const H=input.W0+input.W1*t+input.longitude-.00417807*input.deltaT;
   const d=input.d0+input.d1*t;
   const p=input.P2*sin(H);
   const q=input.P1*cos(d)-input.P2*cos(H)*sin(d);
   return [input.A0+input.A1*t-p,input.B0+input.B1*t-q];
  }
  for(const step of result.trace){
   const h=1e-4,plus=uv(step.offset+h),minus=uv(step.offset-h);
   close(step.a,(plus[0]-minus[0])/(2*h),1e-7);
   close(step.b,(plus[1]-minus[1])/(2*h),1e-7);
  }
 }
});
