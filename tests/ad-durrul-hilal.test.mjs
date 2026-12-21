import test from 'node:test';
import assert from 'node:assert/strict';
import { dataMatahariBulanKitab, interpolateHilalCorrection } from '../src/lib/adDurrulHilal.js';
import tables from '../src/lib/data/ad-durrul-hilal-corrections.json' with {type:'json'};

const samples = [
  { input:{S:106.542,m:183.3721,M:109.3086,A:195.9644,N:245.6933,D:2.7668,O:23.437533},
    expected:{S1:-0.1126,S2:0.0023,R1:0.01667,R2:-0.00014,M1:-1.7296,M2:0.2306,M3:0.0635,M4:0.1130,M5:0.0109,M6:-0.0858,M7:-0.0262,M8:-0.0136,M9:-0.0195,B1:-4.6734,B2:0.2777,B3:-0.2119,B4:0.1502},
    sun:106+25/60+54.1/3600, moon:107+51/60+6.84/3600 },
  { input:{S:136.1099,m:212.9386,M:144.5791,A:227.8929,N:282.5523,D:8.4695,O:23.437522},
    expected:{S1:-1.0411,S2:0.0183,R1:0.01402,R2:-0.00006,M1:-4.6656,M2:0.6553,M3:0.1918,M4:0.2125,M5:0.1006,M6:0.0485,M7:-0.0577,M8:-0.0512,M9:-0.0482,B1:-5.0054,B2:0.1384,B3:-0.2265,B4:0.1727,r1:14017.2233,r2:3172.2676,r3:-2827.7001,r4:57.4526},
    sun:135+5/60+13.56/3600, moon:140+57/60+54.3/3600, latitude:-(4+55/60+14.88/3600), distance:399419.8034 },
];
for (const [index, sample] of samples.entries()) test(`book hilal table example ${index+1}`, () => {
  const result = dataMatahariBulanKitab(sample.input);
  for (const [name, value] of Object.entries(sample.expected)) assert.equal(result.corrections[name].value, value, name);
  assert.ok(Math.abs(result.solarLongitude-sample.sun) < 0.00002);
  assert.ok(Math.abs(result.lunarLongitude-sample.moon) < 0.00002);
  if (sample.latitude) assert.ok(Math.abs(result.lunarLatitude-sample.latitude) < 0.00002);
  if (sample.distance) assert.ok(Math.abs(result.lunarDistanceKm-sample.distance) < 0.0001);
  if (index===1) {
    assert.ok(Math.abs(result.solarDeclination-(16+18/60+33.59/3600))<0.00002);
    assert.ok(Math.abs(result.lunarDeclination-(9+50/60+19.33/3600))<0.00003);
  }
});

test('all 21 transcribed tables preserve continuity and expected trigonometric symmetry', () => {
  assert.equal(Object.keys(tables.tables).length,21);
  for (const [name, values] of Object.entries(tables.tables)) {
    assert.equal(values.length,361,name);
    assert.ok(values.every(Number.isFinite),name);
    assert.equal(values[0] || 0,values[360] || 0,name);
    const cosine = name.startsWith('r') || name.startsWith('R');
    const amplitude = cosine ? values[0] : values[90];
    values.forEach((value, degree) => assert.ok(Math.abs(value-amplitude*(cosine?Math.cos(degree*Math.PI/180):Math.sin(degree*Math.PI/180)))<0.00011, `${name} ${degree}`));
    assert.ok(Math.abs(interpolateHilalCorrection(name,359.999)-interpolateHilalCorrection(name,-0.001))<1e-10);
  }
  assert.throws(()=>interpolateHilalCorrection('unknown',1),RangeError);
  assert.throws(()=>interpolateHilalCorrection('S1',NaN),RangeError);
  assert.throws(()=>dataMatahariBulanKitab({...samples[0].input,A:360}),RangeError);
  assert.throws(()=>dataMatahariBulanKitab({...samples[0].input,O:-1}),RangeError);
});


test('rejects undefined right ascension at a celestial pole',()=>{
  // Artificial but previously accepted input rotates the ecliptic pole by 90°.
  assert.throws(()=>dataMatahariBulanKitab({S:90,m:0,M:0,A:0,N:0,D:0,O:90}),/Asensio rekta tidak terdefinisi/);
  const nearPole=dataMatahariBulanKitab({S:89,m:0,M:0,A:0,N:0,D:0,O:90});
  assert.ok(Number.isFinite(nearPole.solarRightAscension));
});
