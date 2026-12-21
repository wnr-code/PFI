import test from 'node:test';
import assert from 'node:assert/strict';
import {puncakGerhanaMatahariKitab as peak} from '../src/lib/adDurrulSolarPeak.js';

// Printed Kemenag Ad-Durrul Aniq pp. 96, 106, 116, 126, 132, 138.
const samples=[
 {name:'9 Mar 2016',i:{A0:-.06240,B0:.25389,A1:.55020,B1:.17210,R0:.53887,R1:-.00007,S0:-.00723,S1:-.00007,TD:2,deltaT:69.6},tm:-.028170044,time:'01:57:08.99',R:.538871971,S:-.007228028},
 {name:'1 Sep 2016',i:{A0:-.16132,B0:-.29966,A1:.50401,B1:-.14814,R0:.55793,R1:.00011,S0:.01174,S1:.00011,TD:9,deltaT:69.8},tm:.133764738,time:'09:06:51.75',R:.557944714,S:.011754714},
 {name:'20 Apr 2023',i:{A0:.02699,B0:-.42732,A1:.49495,B1:.24417,R0:.54681,R1:.00011,S0:.00067,S1:.00011,TD:4,deltaT:73.5},tm:.298692282,time:'04:16:41.79',R:.546842856,S:.000702856},
 {name:'9 Apr 2043',i:{A0:-.44766,B0:.89792,A1:.51352,B1:.26969,R0:.53538,R1:-.00005,S0:-.01070,S1:-.00005,TD:19,deltaT:87.3},tm:-.036493421,time:'18:56:21.32',R:.535381824,S:-.010698175},
 {name:'29 Apr 2014',i:{A0:.18526,B0:-.98356,A1:.52820,B1:.12210,R0:.55058,R1:.00012,S0:.00442,S1:.00012,TD:6,deltaT:68.7},tm:.075665424,time:'06:03:23.70',R:.550589079,S:.004429079851},
 {name:'15 Feb 2018',i:{A0:.36372,B0:-1.15753,A1:.499,B1:.12832,R0:.56831,R1:-.00009,S0:.02206,S1:-.00009,TD:21,deltaT:70.6},tm:-.124166197,time:'20:51:22.40',R:.568321175,S:.022071174},
];
for(const sample of samples) test(`global solar peak book example ${sample.name}`,()=>{
 const r=peak(sample.i);
 assert.ok(Math.abs(r.tm-sample.tm)<1e-8);
 assert.equal(r.time,sample.time);
 assert.equal(r.dayOffset,0);
 assert.ok(Math.abs(r.R-sample.R)<1e-8);
 assert.ok(Math.abs(r.S-sample.S)<1e-8);
});
test('global peak retains rollover and zero initial shadow vector',()=>{
 const base={...samples[0].i,A0:0,B0:0,deltaT:72,TD:0};
 const r=peak(base);assert.equal(r.M,null);assert.equal(r.tm,0);assert.equal(r.time,'23:58:48.00');assert.equal(r.dayOffset,-1);
 const next=peak({...base,TD:23.9,deltaT:-720});assert.equal(next.time,'00:06:00.00');assert.equal(next.dayOffset,1);
});
test('invalid or degenerate elements do not produce a plausible-looking peak',()=>{
 for(const patch of [{A0:NaN},{A1:0,B1:0},{TD:24.1},{TD:-1},{R0:0},{deltaT:86401},{A0:100,A1:.1,B1:0,B0:0}]) assert.throws(()=>peak({...samples[0].i,...patch}),RangeError);
});

test('printed TD 24 keeps the date rollover rather than rejecting midnight',()=>{
 const result=peak({...samples[0].i,A0:0,B0:0,TD:24,deltaT:0});
 assert.equal(result.time,'00:00:00.00');assert.equal(result.dayOffset,1);
});
