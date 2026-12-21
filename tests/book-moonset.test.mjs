import test from 'node:test';
import assert from 'node:assert/strict';
import { bookMoonsetUncertain } from '../src/lib/bookMoonset.js';

test('moonset safeguard covers negative and exact-zero book altitude, including old results',()=>{
  assert.equal(bookMoonsetUncertain({muktsulApplicable:true,topocentricAltitude:-0.2,estimatedMoonset:'2013-07-08T11:00:00Z'}),true);
  assert.equal(bookMoonsetUncertain({muktsulApplicable:true,topocentricAltitude:0}),true);
  assert.equal(bookMoonsetUncertain({muktsulApplicable:true,topocentricAltitude:0.001}),false);
  assert.equal(bookMoonsetUncertain({muktsulApplicable:false,topocentricAltitude:-1}),false);
  assert.equal(bookMoonsetUncertain({muktsulApplicable:true,topocentricAltitude:null}),false);
  assert.equal(bookMoonsetUncertain(null),false);
});
