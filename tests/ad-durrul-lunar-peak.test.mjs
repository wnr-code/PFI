import test from 'node:test';
import assert from 'node:assert/strict';
import {puncakGerhanaBulanKitab as peak} from '../src/lib/adDurrulLunarPeak.js';

// Translation pp. 208, 214 and 218: printed inputs, not independently validated.
const samples=[
 {name:'2015 total',i:{x0:389.9423,y0:1404.0205,x1:1587.2417,y1:-485.7107,L10:5156.8307,L11:.8437,L20:3237.9299,L21:.8668,Sc0:889.8820,Sc1:.1817,TD:12,deltaT:69.1},T:.02287091,time:'12:00:13.24',p:2.079018772,u:1.000846997,kind:'total'},
 {name:'2017 partial',i:{x0:-1189.9133,y0:2706.7876,x1:1702.2366,y1:343.6935,L10:5228.5836,L11:1.4858,L20:3336.1332,L21:1.4740,Sc0:907.9605,Sc1:.3144,TD:18,deltaT:70.3},T:.363164796,time:'18:20:37.09',p:1.288648156,u:.246633259,kind:'partial'},
 {name:'2016 penumbral',i:{x0:1453.0815,y0:3492.2823,x1:1565.0999,y1:-500.8841,L10:5141.5168,L11:-.6013,L20:3216.4505,L21:-.5785,Sc0:885.9677,Sc1:-.1253,TD:12,deltaT:69.6},T:-.194409955,time:'11:47:10.52',p:.774626627,u:-.31176614,kind:'penumbral'},
];
for(const s of samples) test(`lunar book example ${s.name}`,()=>{
 const r=peak(s.i);
 assert.ok(Math.abs(r.T-s.T)<1e-8); assert.equal(r.time,s.time); assert.equal(r.dayOffset,0);
 assert.ok(Math.abs(r.magnitudeP-s.p)<1e-8); assert.ok(Math.abs(r.magnitudeU-s.u)<1e-8); assert.equal(r.kind,s.kind);
});
test('source leaves exact zero boundaries unclassified, but total at one',()=>{
 const base={x0:0,y0:2,x1:1,y1:0,L10:4,L11:0,L20:2,L21:0,Sc0:1,Sc1:0,TD:0,deltaT:0};
 assert.equal(peak(base).kind,null); // Mag U=0
 assert.equal(peak({...base,L10:2,L20:1}).kind,null); // Mag P=0
 assert.equal(peak({...base,L10:5,L20:4}).kind,'total'); // Mag U=1
 assert.equal(peak({...base,L10:1,L20:0}).kind,'none');
});
test('rounding and invalid geometry do not produce plausible results',()=>{
 const b=samples[0].i;
 assert.deepEqual([peak({...b,x0:0,y0:0,TD:0,deltaT:72}).time,peak({...b,x0:0,y0:0,TD:0,deltaT:72}).dayOffset],['23:58:48.00',-1]);
 assert.equal(peak({...b,x0:0,y0:0,TD:24,deltaT:0}).dayOffset,1);
 for (const patch of [{x0:NaN},{x1:0,y1:0},{TD:25},{Sc0:0},{deltaT:86401},{L10:1,L20:10,L11:0,L21:0},{x0:1e9,x1:1,y1:0}]) assert.throws(()=>peak({...b,...patch}),RangeError);
});
