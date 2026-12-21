import test from 'node:test';
import assert from 'node:assert/strict';
import {formatDms,dmsParts} from '../src/lib/angles.js';

test('DMS seconds and minutes carry correctly across boundaries',()=>{
 assert.equal(formatDms(12+59/60+59.999/3600),'13° 00′ 00.00″');
 assert.equal(formatDms(-(6+12/60+59.999/3600)),'−6° 13′ 00.00″');
 assert.equal(formatDms(-1/36000000),'0° 00′ 00.00″');
 assert.equal(formatDms(NaN),'—');
 assert.deepEqual(dmsParts(107+36/60+32/3600),{negative:false,degrees:107,minutes:36,seconds:32});
});

test('book azimuth subtraction is not silently replaced by the circular shortest angle', async()=>{
 const {bookAzimuthDifference:difference}=await import('../src/lib/angles.js');
 assert.deepEqual(difference(1,359),{raw:-358,shortest:2,bookPosition:'south',crossesSeam:true});
 assert.deepEqual(difference(359,1),{raw:358,shortest:-2,bookPosition:'north',crossesSeam:true});
 assert.deepEqual(difference(20,20),{raw:0,shortest:0,bookPosition:null,crossesSeam:false});
 assert.equal(difference(180,0).shortest,null);
 assert.throws(()=>difference(360,0),RangeError);
});
