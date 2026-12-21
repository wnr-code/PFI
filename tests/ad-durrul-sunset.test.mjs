import test from 'node:test';
import assert from 'node:assert/strict';
import {ghurubWasatyKitab} from '../src/lib/adDurrulSunset.js';
import {dataGerakKitab} from '../src/lib/adDurrulMotion.js';
import daily from '../src/lib/data/ad-durrul-solar-daily.json' with {type:'json'};

const examples=[
  {input:{year:1434,month:8,day:29,solarMonth:7,solarDay:8,latitude:-7.2,longitude:113.25,elevation:5,zone:7},m:182.6349,declination:22+23/60+27.41/3600,equation:-306.66,lmt:'17:57:07'},
  {input:{year:1434,month:9,day:30,solarMonth:8,solarDay:7,latitude:-(8+39/60+26.52/3600),longitude:114+21/60+41.1/3600,elevation:2,zone:7},m:212.2029,declination:16+13/60+27.93/3600,equation:-340.72,lmt:'17:59:14'},
  {input:{year:1434,month:2,day:28,solarMonth:1,solarDay:11,latitude:49.25,longitude:-(123+10/60),elevation:0,zone:-8},m:7.198,declination:-(21+50/60+59.82/3600),equation:-460.49,lmt:'16:23:01'},
  // The page heading gives 18:17:47, but its displayed formula calculates
  // 18:20:00.72 and the following motion table uses 18:20:01.
  {input:{year:-52,month:2,day:28,solarMonth:4,solarDay:10,latitude:21+25/60+18.89/3600,longitude:39+49/60+46.27/3600,elevation:304,zone:3},m:120.8994,declination:8+12/60+0.46/3600,equation:-70.1,lmt:'18:20:01'},
];
for(const [i,sample] of examples.entries()) test(`book ghurub example ${i+1}`,()=>{
  const result=ghurubWasatyKitab(sample.input);
  assert.equal(result.m,sample.m);
  assert.ok(Math.abs(result.declination-sample.declination)<1e-10);
  assert.equal(result.equationSeconds,sample.equation);
  assert.equal(result.lmt.time,sample.lmt);
  assert.equal(result.lmt.dayOffset,0);
  assert.ok(Math.abs(result.zoneTime.hours-(result.lmt.hours+sample.input.zone-sample.input.longitude/15))<1e-10);
  const [hour,minute,second]=result.lmt.time.split(':').map(Number);
  const motion=dataGerakKitab({...sample.input,hour,minute,second});
  assert.ok(Number.isFinite(motion.result.A));
});

test('fixed solar tables retain daily values and reject invalid or polar sunset',()=>{
  assert.equal(Object.keys(daily.months).length,12);
  assert.equal(daily.months['2'].equationSeconds.length,29);
  for (const m of Object.values(daily.months)) {
    assert.equal(m.equationSeconds.length,m.declinationArcseconds.length);
    assert.ok(m.declinationArcseconds.every(v=>Number.isFinite(v)&&Math.abs(v)<=24*3600));
    assert.ok(m.equationSeconds.every(v=>Number.isFinite(v)&&Math.abs(v)<20*60));
  }
  for(const patch of [{solarMonth:13},{solarDay:32},{latitude:90},{elevation:-1},{longitude:181},{zone:7.5}]) assert.throws(()=>ghurubWasatyKitab({...examples[0].input,...patch}),RangeError);
  assert.throws(()=>ghurubWasatyKitab({...examples[0].input,latitude:89}),/Ghurub tidak terjadi/);
});

test('zone-time day rollover is reported without wrapping away the date change',()=>{
  const result=ghurubWasatyKitab({...examples[0].input,longitude:-180,zone:14});
  assert.equal(result.zoneTime.dayOffset,1);
  assert.equal(result.lmt.dayOffset,0);
});


test('grazing the sunset altitude at either extremum is not a sunset crossing',()=>{
 const input={...examples[0].input,latitude:0},base=ghurubWasatyKitab(input);
 // With positive declination, the northern boundary touches at lower
 // culmination, the southern boundary at upper culmination.
 const north=90-base.declination+base.solarAltitude;
 const south=base.solarAltitude-90+base.declination;
 for(const latitude of [north,south]) assert.throws(()=>ghurubWasatyKitab({...input,latitude}),/batas singgung/);
 assert.doesNotThrow(()=>ghurubWasatyKitab({...input,latitude:north-.001}));
 assert.throws(()=>ghurubWasatyKitab({...input,latitude:north+.001}),/Ghurub tidak terjadi/);
 assert.doesNotThrow(()=>ghurubWasatyKitab({...input,latitude:south+.001}));
 assert.throws(()=>ghurubWasatyKitab({...input,latitude:south-.001}),/Ghurub tidak terjadi/);
});
