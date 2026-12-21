import test from 'node:test';
import assert from 'node:assert/strict';
import {centreAboveHorizonDuring,eclipseTimeline,position} from '../src/lib/astro.js';
import {InverseRefraction,Refraction} from 'astronomy-engine';
const site={lat:83,lon:112,elev:0,offset:0};

test('checks the entire interval, not only start, maximum and end',()=>{
 const now=new Date('2025-09-07T16:33:30Z');
 const e=eclipseTimeline(now,site).find(item=>item.body==='Moon');
 assert.ok(e.contacts.start<0&&e.contacts.peak<0&&e.contacts.end<0);
 assert.ok(e.contacts.current>0);
 assert.equal(e.visible,true);assert.equal(e.active,true);
 assert.equal(centreAboveHorizonDuring('Moon',e.start,e.end,site),true);
 // Both narrower intervals bracket the centre's rise; one is entirely below.
 assert.equal(centreAboveHorizonDuring('Moon','2025-09-07T15:30:00Z','2025-09-07T16:00:00Z',site),false);
 assert.equal(centreAboveHorizonDuring('Moon','2025-09-07T16:00:00Z','2025-09-07T16:20:00Z',site),true);
 assert.ok(position('Moon',new Date('2025-09-07T16:20:00Z'),site).alt>0);
});

test('horizon check uses the inverse of the same refraction model and rejects invalid intervals',()=>{
 const geometric=InverseRefraction('normal',0);
 assert.ok(geometric<0);
 assert.ok(Math.abs(geometric+Refraction('normal',geometric))<1e-12);
 assert.equal(centreAboveHorizonDuring('Moon',null,'2025-09-07T16:00Z',site),null);
 assert.equal(centreAboveHorizonDuring('Moon','invalid','2025-09-07T16:00Z',site),null);
 assert.equal(centreAboveHorizonDuring('Moon','2025-09-07T16:00Z','2025-09-07T16:00Z',site),null);
 assert.equal(centreAboveHorizonDuring('Mars','2025-09-07T15:00Z','2025-09-07T16:00Z',site),null);
});
