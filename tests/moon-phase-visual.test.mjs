import test from 'node:test';
import assert from 'node:assert/strict';
import {moonPhaseShape, moonSimulationInstant} from '../src/lib/moonPhaseVisual.js';
import {lunar} from '../src/lib/astro.js';

test('idealized lunar shape has correct crescent, half and gibbous terminators',()=>{
 assert.equal(moonPhaseShape(0,0).kind,'dark');
 assert.equal(moonPhaseShape(100,180).kind,'full');
 assert.match(moonPhaseShape(25,45).path,/A 25 50 0 0 0 0 -50/);
 assert.match(moonPhaseShape(50,90).path,/L 0 -50/);
 assert.match(moonPhaseShape(75,135).path,/A 25 50 0 0 1 0 -50/);
 assert.equal(moonPhaseShape(75,135).waxing,true);
 assert.equal(moonPhaseShape(75,225).waxing,false);
 assert.equal(moonPhaseShape(75,495).waxing,true);
 assert.equal(moonPhaseShape(-1,10),null);
 assert.equal(moonPhaseShape(NaN,10),null);
});

test('simulation time is local at selected fixed offset and rejects invalid dates',()=>{
 assert.equal(moonSimulationInstant('2026-11-18','21:15',7).toISOString(),'2026-11-18T14:15:00.000Z');
 assert.equal(moonSimulationInstant('2026-11-18','00:15',9).toISOString(),'2026-11-17T15:15:00.000Z');
 assert.equal(moonSimulationInstant('2026-02-30','21:15',7),null);
 assert.equal(moonSimulationInstant('2101-01-01','12:00',7),null);
 assert.equal(moonSimulationInstant('2026-01-01','24:00',7),null);
 assert.equal(moonSimulationInstant('','',7),null);
});

test('both gibbous phases use the actual calculated illumination',()=>{
 for(const [date,phase,waxing] of [['2026-11-18T14:15:00Z',3,true],['2026-11-27T14:15:00Z',5,false]]){
  const moon=lunar(new Date(date));
  assert.equal(moon.phase,phase);assert.ok(moon.illumination>50&&moon.illumination<100);
  const shape=moonPhaseShape(moon.illumination,moon.angle);
  assert.equal(shape.waxing,waxing);assert.equal(shape.kind,'partial');
  assert.match(shape.path,/ 0 0 1 0 -50/);
 }
});
