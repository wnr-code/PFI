import test from 'node:test';
import assert from 'node:assert/strict';
import { dataGerakKitab } from '../src/lib/adDurrulMotion.js';
import { dataMatahariBulanKitab } from '../src/lib/adDurrulHilal.js';
import tables from '../src/lib/data/ad-durrul-motion.json' with {type:'json'};

const samples = [
  {input:{year:1434,month:8,day:29,hour:17,minute:57,second:7,longitude:113.25}, expected:{alamah:2456481,h:2,p:3,S:106.542,m:183.3721,M:109.3086,A:195.9644,N:245.6933,D:2.7668,O:23.437533,ST:82.5652}, seconds:0, solar:106.4317, lunar:107.8519},
  {input:{year:1434,month:9,day:30,hour:17,minute:59,second:14,longitude:114+21/60+41.1/3600}, expected:{alamah:2456511,h:4,p:3,S:136.1099,m:212.9386,M:144.5791,A:227.8929,N:282.5523,D:8.4695,O:23.437522,ST:111.5498}, seconds:-267, solar:135.0871, lunar:140.9651},
  {input:{year:1434,month:2,day:28,hour:16,minute:23,second:1,longitude:-(123+10/60)}, expected:{alamah:2456303,h:6,p:5,S:291.6795,m:8.5181,M:291.7021,A:38.1218,N:58.6922,D:0.0226,O:23.437596,ST:120.5944}, seconds:56740},
  {input:{year:-52,month:2,day:28,hour:18,minute:20,second:1,longitude:39+49/60+46.27/3600}, expected:{alamah:1929714,h:6,p:1,S:20.3181,m:121.8534,M:21.0822,A:113.5044,N:342.7624,D:0.7645,O:23.623554,ST:75.5016}, seconds:17621},
];
for (const [index, sample] of samples.entries()) test(`book motion table example ${index+1} and corrections`, () => {
  const motion=dataGerakKitab(sample.input);
  assert.equal(motion.longitudeSeconds,sample.seconds);
  assert.deepEqual(motion.result,sample.expected);
  assert.equal(motion.baseYear,index === 3 ? -60 : 1410);
  assert.equal(motion.remainder,index === 3 ? 8 : 24);
  const positions=dataMatahariBulanKitab(motion.result);
  if (sample.solar !== undefined) assert.ok(Math.abs(positions.solarLongitude-sample.solar)<1e-7);
  if (sample.lunar !== undefined) assert.ok(Math.abs(positions.lunarLongitude-sample.lunar)<1e-7);
});

test('table coverage, boundaries and east/west longitude correction', () => {
  for (const [name,count] of Object.entries({majmuah:67,mabsuthah:31,months:12,days:30,hours:25,minutes:61,seconds:61})) assert.equal(Object.keys(tables[name]).length,count,name);
  for (const year of [-180,0,1800,1829]) assert.doesNotThrow(()=>dataGerakKitab({...samples[0].input,year}));
  for (const patch of [{year:-181},{year:1830},{year:1434.5},{month:0},{month:13},{day:0},{day:32},{hour:24},{minute:60},{second:60},{longitude:181},{longitude:NaN}]) assert.throws(()=>dataGerakKitab({...samples[0].input,...patch}),RangeError);
  const west=dataGerakKitab({...samples[0].input,longitude:112.25});
  const east=dataGerakKitab({...samples[0].input,longitude:114.25});
  assert.equal(west.longitudeSeconds,240);
  assert.equal(east.longitudeSeconds,-240);
  assert.ok(west.result.A > samples[0].expected.A);
  assert.ok(east.result.A < samples[0].expected.A);
  assert.equal(west.result.h,samples[0].expected.h);
});


test('longitude-second rounding is symmetric east and west at half-second boundaries',()=>{
 const base=samples[0].input;
 for (const n of [0,1,10,100]) {
  const difference=(n+0.5)/240;
  const west=dataGerakKitab({...base,longitude:113.25-difference});
  const east=dataGerakKitab({...base,longitude:113.25+difference});
  assert.equal(west.longitudeSeconds,n+1);
  assert.equal(east.longitudeSeconds,-(n+1));
 }
 const less=.4999/240;
 assert.equal(dataGerakKitab({...base,longitude:113.25-less}).longitudeSeconds,0);
 assert.equal(Math.abs(dataGerakKitab({...base,longitude:113.25+less}).longitudeSeconds),0);
});
