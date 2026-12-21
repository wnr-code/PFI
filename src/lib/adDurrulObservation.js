import { ijtimaAdDurrul } from './adDurrul.js';
import { dataGerakKitab } from './adDurrulMotion.js';
import { ghurubWasatyKitab } from './adDurrulSunset.js';

const DAY = 86400000;
const MIN_MARGIN_MS = 10 * 60000;

// Estimate the first book-table sunset after the book-table conjunction.
// Gregorian proleptic calendar is used; before Gregorian reform the book's
// historic date examples use a different convention, so refuse to guess.
// This is diagnostic only, not a visibility or official month decision.
export function pilihPengamatanKitab({year, month, latitude, longitude, elevation, zone} = {}) {
  const conjunction = ijtimaAdDurrul(year,month);
  if (!Number.isInteger(zone) || zone < -12 || zone > 14) throw new RangeError('Zona waktu tidak valid.');
  const conjMs = Date.parse(conjunction.utc);
  const local = new Date(conjMs + zone * 3600000);
  const localDay = new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate()));
  if (localDay.getTime() < Date.UTC(1582,9,15)) throw new RangeError('Tanggal sebelum 15 Oktober 1582 memerlukan konversi kalender historis yang belum didukung.');
  const weekday = localDay.getUTCDay()+1;
  const alamah = Math.floor(localDay.getTime()/DAY + 2440587.5);
  const candidates = [27,28,29,30].map(day => ({day, data:dataGerakKitab({year,month,day,hour:0,minute:0,second:0,longitude:113.25}).result}));
  const matches = candidates.filter(candidate => candidate.data.h===weekday && candidate.data.alamah===alamah);
  if(matches.length !== 1) throw new RangeError('Tanggal tabel tidak dapat dicocokkan dengan hari dan tanggal lokal ijtimak.');
  const conjunctionDay = matches[0].day;
  function sunsetFor(offset) {
    const observationDate = new Date(+localDay + offset * DAY);
    const day = conjunctionDay + offset;
    const sunset = ghurubWasatyKitab({year,month,day,solarMonth:observationDate.getUTCMonth()+1,solarDay:observationDate.getUTCDate(),latitude,longitude,elevation,zone});
    if (sunset.lmt.dayOffset!==0 || sunset.zoneTime.dayOffset!==0) throw new RangeError('Perbedaan hari LMT dan waktu daerah memerlukan penanganan manual.');
    const sunsetMs = +observationDate + (sunset.lmt.hours - longitude/15)*3600000;
    return {day, date:observationDate.toISOString().slice(0,10), sunset, sunsetMs};
  }
  const sameDay = sunsetFor(0);
  const differenceMs = sameDay.sunsetMs-conjMs;
  if (Math.abs(differenceMs)<MIN_MARGIN_MS) throw new RangeError('Ijtimak dan perkiraan ghurub kurang dari 10 menit; pilih secara manual karena ketidakpastian waktu.');
  const chosen = differenceMs>0 ? sameDay : sunsetFor(1);
  if (chosen.sunsetMs <= conjMs) throw new RangeError('Ghurub setelah ijtimak tidak ditemukan pada rentang ini.');
  const [hour,minute,second] = chosen.sunset.lmt.time.split(':').map(Number);
  const motion = dataGerakKitab({year,month,day:chosen.day,hour,minute,second,longitude});
  return {conjunction, conjunctionLocalDate:localDay.toISOString().slice(0,10), conjunctionDay, weekday, candidates:candidates.map(({day,data})=>({day,alamah:data.alamah,h:data.h})), observationDate:chosen.date, observationDay:chosen.day, sunset:chosen.sunset, sunsetUtc:new Date(chosen.sunsetMs).toISOString(), motion, sameDayDifferenceSeconds:differenceMs/1000, uncertaintyThresholdMinutes:MIN_MARGIN_MS/60000};
}
