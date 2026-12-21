import test from 'node:test';import assert from 'node:assert/strict';
import {koefisienLokasiKitab as coeff} from '../src/lib/adDurrulSiteCoefficients.js';
const close=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
test('interpolates and corrects Palembang and Sampang book examples',()=>{
 let r=coeff({latitude:-(2+55/60),elevation:8,lower:2,upper:3,p1Lower:.03467,p1Upper:.05199,p2Lower:.99940,p2Upper:.99864});close(r.p1,-.05054673,1e-8);close(r.p2,.998704586,1e-9);
 r=coeff({latitude:-7.2,elevation:0,lower:7,upper:8,p1Lower:.12106,p1Upper:.13825,p2Lower:.99260,p2Upper:.99033});close(r.p1,-.124498);close(r.p2,.992146);
 r=coeff({latitude:1+8/60,elevation:0,lower:1,upper:2,p1Lower:.01734,p1Upper:.03467,p2Lower:.99985,p2Upper:.99940});close(r.p1,.019650666,1e-9);close(r.p2,.99979);
});
test('handles equator and exact table edge without inventing values',()=>{
 const data={latitude:0,elevation:100,lower:0,upper:1,p1Lower:0,p1Upper:.01734,p2Lower:1,p2Upper:.99985};const r=coeff(data);assert.equal(r.p1,0);close(r.p2,1+100/6378140);
 assert.throws(()=>coeff({...data,p1Lower:.01}),/harus nol/);
 const south=coeff({...data,latitude:-1,elevation:0});close(south.p1,-.01734);close(south.p2,.99985);
});
test('rejects extrapolation, missing table numbers, and nonadjacent rows',()=>{
 const b={latitude:-7.2,elevation:0,lower:7,upper:8,p1Lower:.12106,p1Upper:.13825,p2Lower:.9926,p2Upper:.99033};
 for(const patch of [{lower:5},{latitude:9},{elevation:-1},{p1Upper:NaN},{p2Lower:2},{lower:7.1}])assert.throws(()=>coeff({...b,...patch}),RangeError);
});
