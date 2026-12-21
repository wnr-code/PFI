import test from 'node:test';
import assert from 'node:assert/strict';
import {rangkaianHilalKitab} from '../src/lib/adDurrulChain.js';
import {pilihPengamatanKitab} from '../src/lib/adDurrulObservation.js';
import {horizonHilalKitab} from '../src/lib/adDurrulHorizon.js';
const cases=[
 {year:1434,month:8,latitude:-7.2,longitude:113.25,elevation:5,zone:7},
 {year:1434,month:9,latitude:-(8+39/60+26.52/3600),longitude:114+21/60+41.1/3600,elevation:2,zone:7},
 {year:1434,month:2,latitude:49.25,longitude:-(123+10/60),elevation:0,zone:-8},
 {year:1448,month:11,latitude:-7.2,longitude:113.25,elevation:5,zone:7},
];
for(const input of cases) test(`chain preserves individual stage inputs ${input.year}/${input.month}`,()=>{
 const o=pilihPengamatanKitab(input);const h=horizonHilalKitab({motion:o.motion.result,latitude:input.latitude,longitude:input.longitude,elevation:input.elevation});
 const r=rangkaianHilalKitab(input);assert.deepEqual(r.observation,o);assert.deepEqual(r.horizon,h);
 assert.ok(Number.isFinite(r.horizon.hcPrime));assert.ok(Number.isFinite(r.horizon.illumination.percent));
});
test('chain does not bypass observation safety boundaries',()=>{
 assert.throws(()=>rangkaianHilalKitab({...cases[0],year:-52,month:2}),/kalender historis/);
 assert.throws(()=>rangkaianHilalKitab({...cases[0],year:1416,month:10}),/kurang dari 10 menit/);
 assert.throws(()=>rangkaianHilalKitab({...cases[0],latitude:89}),/Ghurub tidak terjadi/);
});
