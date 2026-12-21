import test from 'node:test';
import assert from 'node:assert/strict';
import {dataGerakKitab} from '../src/lib/adDurrulMotion.js';
import {horizonHilalKitab, azimuthHorizonKitab} from '../src/lib/adDurrulHorizon.js';
import {dataMatahariBulanKitab} from '../src/lib/adDurrulHilal.js';

const dms=(d,m,s)=>d+m/60+s/3600;
// Independent printed outputs, not modern ephemeris; pp. 28–29, 42–43, 49–50, 55–56.
const examples=[
 {name:'Sampang 1434',motion:{year:1434,month:8,day:29,hour:17,minute:57,second:7,longitude:113.25},lat:-7.2,elev:5,hc:dms(0,32,58.93),alt:-dms(0,21,6.92),azMoon:dms(288,2,51.34),azSun:dms(292,29,39.86),elo:dms(4,40,40.39),nh:0.1683},
 {name:'Banyuwangi 1434',motion:{year:1434,month:9,day:30,hour:17,minute:59,second:14,longitude:dms(114,21,41.1)},lat:-dms(8,39,26.52),elev:2,hc:dms(4,13,10.79),alt:dms(3,17,15.62),azMoon:dms(280,38,5.23),azSun:dms(286,21,54.1),elo:dms(7,40,1.91),nh:0.45249},
 {name:'Vancouver 1434',motion:{year:1434,month:2,day:28,hour:16,minute:23,second:1,longitude:-dms(123,10,0)},lat:49.25,elev:0,hc:dms(4,31,23.8),alt:dms(3,25,20.33),azMoon:dms(237,33,25.6),azSun:dms(236,46,8.93),elo:dms(5,25,36.21),nh:0.2252},
 {name:'Mekah −52',motion:{year:-52,month:2,day:28,hour:18,minute:20,second:1,longitude:dms(39,49,46.27)},lat:dms(21,25,18.89),elev:304,hc:dms(2,6,11.82),alt:dms(1,43,32.44),azMoon:dms(278,54,8.44),azSun:dms(279,47,23.9),elo:dms(3,33,57.98),nh:0.0987},
];
for(const sample of examples) test(`book horizon: ${sample.name}`,()=>{
 const motion=dataGerakKitab(sample.motion).result;
 const r=horizonHilalKitab({motion,latitude:sample.lat,longitude:sample.motion.longitude,elevation:sample.elev});
 for(const [key,expected] of [['hc',sample.hc],['hcPrime',sample.alt],['azMoon',sample.azMoon],['azSun',sample.azSun],['elongation',sample.elo]])
  assert.ok(Math.abs(r[key]-expected)<0.001, `${key}: ${r[key]} vs ${expected}`);
 assert.ok(Math.abs(r.illumination.percent-sample.nh)<0.00015);
 assert.equal(r.corrected,r.afterParallax>0);
});
test('rejects invalid or missing site and motion inputs',()=>{
 const motion=dataGerakKitab(examples[0].motion).result;
 const valid={motion,latitude:-7.2,longitude:113.25,elevation:5};
 for(const patch of [{motion:{...motion,ST:360}},{latitude:90},{latitude:NaN},{longitude:181},{elevation:-1}]) assert.throws(()=>horizonHilalKitab({...valid,...patch}),RangeError);
});


test('azimuth is undefined at zenith and nadir, rather than an arbitrary direction',()=>{
 assert.throws(()=>azimuthHorizonKitab(30,30,0), /Azimut tidak terdefinisi/);
 assert.throws(()=>azimuthHorizonKitab(30,-30,180), /Azimut tidak terdefinisi/);
 assert.ok(Math.abs(azimuthHorizonKitab(0,0,90)-270)<1e-10);
 assert.ok(Math.abs(azimuthHorizonKitab(0,0,270)-90)<1e-10);
 const motion=dataGerakKitab(examples[0].motion).result;
 const lunar=dataMatahariBulanKitab(motion);
 assert.throws(()=>horizonHilalKitab({motion:{...motion,ST:lunar.lunarRightAscension},latitude:lunar.lunarDeclination,longitude:0,elevation:5}),/Azimut tidak terdefinisi/);
});


test('book horizon rejects tangent solar altitude without inventing a crossing',()=>{
 const input=examples[0],motion=dataGerakKitab(input.motion).result,data=dataMatahariBulanKitab(motion);
 const hm=-(15/60+59.63/3600)/data.solarDistanceAU-34.5/60-(1.76/60)*Math.sqrt(input.elev);
 const north=90-data.solarDeclination+hm,south=hm-90+data.solarDeclination;
 const horizon=latitude=>horizonHilalKitab({motion,latitude,longitude:input.motion.longitude,elevation:input.elev});
 for(const latitude of [north,south]) assert.throws(()=>horizon(latitude),/batas singgung/);
 assert.doesNotThrow(()=>horizon(north-.001));assert.throws(()=>horizon(north+.001),/Ghurub tidak tersedia/);
 assert.doesNotThrow(()=>horizon(south+.001));assert.throws(()=>horizon(south-.001),/Ghurub tidak tersedia/);
});

test('book horizon z is the literal azimuth subtraction',()=>{
 for(const sample of examples){
  const motion=dataGerakKitab(sample.motion).result;
  const h=horizonHilalKitab({motion,latitude:sample.lat,longitude:sample.motion.longitude,elevation:sample.elev});
  assert.equal(h.z,h.azMoon-h.azSun);
  assert.equal(h.z,h.azimuthComparison.raw);
 }
});

test('book azimuth has no unique geographic north at the exact poles',()=>{
 for(const lat of [-90,90]){
  assert.throws(()=>azimuthHorizonKitab(lat,15,30),/kutub geografis/);
  assert.ok(Number.isFinite(azimuthHorizonKitab(lat*.999999,15,30)));
 }
});
