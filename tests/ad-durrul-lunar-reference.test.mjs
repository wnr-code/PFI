import test from 'node:test';
import assert from 'node:assert/strict';
import {SearchLunarEclipse} from 'astronomy-engine';
import table from '../src/lib/data/ad-durrul-lunar-eclipses.json' with {type:'json'};
import {kontakGerhanaBulanKitab} from '../src/lib/adDurrulLunarContacts.js';

// Diagnostics only: two model predictions are not observations. UT≈UTC;
// the library returns average semidurations, while the book uses its table.
test('compare three book lunar peaks and expose the near-boundary model difference',()=>{
 for (const [date,deltaT,kind] of [['2015-04-04',69.1,'total'],['2017-08-07',70.3,'partial'],['2016-03-23',69.6,'penumbral']]) {
  const row=table.items.find(r=>r.dateTD===date);
  const book=kontakGerhanaBulanKitab({...row,deltaT,latitude:-7.25,longitude:112.75});
  const midnight=Date.parse(`${date}T00:00:00Z`);
  const modern=SearchLunarEclipse(new Date(midnight-86400000));
  assert.equal(book.peak.kind,kind);assert.equal(modern.kind,kind);
  const bookPeak=midnight+book.peak.utHours*3600000;
  assert.ok(Math.abs(modern.peak.date.getTime()-bookPeak)<12000, date);
  if (kind==='total') {
   const minutesDifference=modern.sd_total-book.groups.total.halfDuration*60;
   assert.ok(minutesDifference>3.5 && minutesDifference<4.5, `half-duration difference: ${minutesDifference} min`);
  }
 }
});
