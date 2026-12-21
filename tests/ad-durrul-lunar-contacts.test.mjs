import test from 'node:test';
import assert from 'node:assert/strict';
import table from '../src/lib/data/ad-durrul-lunar-eclipses.json' with {type:'json'};
import {kontakGerhanaBulanKitab as calculate} from '../src/lib/adDurrulLunarContacts.js';
const row=date=>table.items.find(r=>r.dateTD===date);
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
test('2015 total reproduces printed Surabaya timings and angles pp. 208–211',()=>{
 const r=calculate({...row('2015-04-04'),deltaT:69.1,latitude:-7.25,longitude:112.75});
 close(r.L3,1458.177511);close(r.delta,-1456.669952);close(r.H,291.9199004);close(r.groups.penumbra.halfDuration,2.980212076);close(r.groups.umbra.halfDuration,1.742150554);close(r.groups.total.halfDuration,.039935991);
 close(r.groups.penumbra.start.offsetHours+r.peak.utHours,9+1/60+24.48/3600,.02/3600);close(r.groups.total.start.offsetHours+r.peak.utHours,11+57/60+49.47/3600,.02/3600);close(r.groups.total.end.offsetHours+r.peak.utHours,12+2/60+37.01/3600,.02/3600);
 close(r.midpoint.altitude,22+21/60+26.32/3600,0.00001);close(r.midpoint.azimuth,92+45/60+35.16/3600,0.00001);
 close(r.groups.penumbra.start.altitude,-(20+33/60+36.03/3600),0.00001);
});
test('2017 partial and 2016 penumbral phases match source examples',()=>{
 const partial=calculate({...row('2017-08-07'),deltaT:70.3,latitude:-7.2,longitude:113.25});
 close(partial.groups.penumbra.halfDuration,2.509963527);close(partial.groups.umbra.halfDuration,.961588283);assert.equal(partial.groups.total,null);close(partial.groups.umbra.start.offsetHours+partial.peak.utHours,17+22/60+55.37/3600,.02/3600);
 const penumbral=calculate({...row('2016-03-23'),deltaT:69.6,latitude:-6.2,longitude:106.8});
 close(penumbral.groups.penumbra.halfDuration,2.128211273);assert.equal(penumbral.groups.umbra,null);assert.equal(penumbral.groups.total,null);
});
test('contact computation rejects invalid data and preserves day offset',()=>{
 const base={...row('2015-04-04'),deltaT:69.1,latitude:-7.25,longitude:112.75};
 assert.throws(()=>calculate({...base,L30:-1,L31:0}),/radius/);assert.throws(()=>calculate({...base,latitude:91}),/koordinat/);
 const r=calculate({...base,TD:0});assert.equal(r.groups.penumbra.start.dayOffset,-1);assert.equal(r.groups.penumbra.end.dayOffset,0);
});
