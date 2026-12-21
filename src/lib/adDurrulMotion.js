import tables from './data/ad-durrul-motion.json' with { type: 'json' };

const angles = ['S','m','M','A','N','D','ST'];
const fullFields = ['alamah','h','p',...angles.slice(0,6),'O','ST'];
const normalize = (n, mod) => ((n % mod) + mod) % mod;
const rounded = (n, places) => Number(n.toFixed(places));

// Book pp. 18–19 and 237–245: date is the kitab table date, not an
// automatically converted Hijri civil date. Local mean time is supplied by caller.
export function dataGerakKitab({ year, month, day, hour, minute, second, longitude } = {}) {
  if (!Number.isInteger(year) || year < -180 || year > 1829 ||
      !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(day) || day < 1 || day > 31 ||
      !Number.isInteger(hour) || hour < 0 || hour > 23 ||
      !Number.isInteger(minute) || minute < 0 || minute > 59 ||
      !Number.isInteger(second) || second < 0 || second > 59 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('Tahun, bulan, tanggal tabel, waktu LMT, atau bujur tidak valid.');
  }
  const baseYear = Math.floor(year / 30) * 30, remainder = year - baseYear;
  const rows = [
    {kind:'majmuah', index:baseYear, values:tables.majmuah[baseYear]},
    {kind:'mabsuthah', index:remainder, values:tables.mabsuthah[remainder]},
    {kind:'month', index:month, values:tables.months[month]},
    {kind:'day', index:Math.min(day,30), values:tables.days[Math.min(day,30)]},
    ...(day === 31 ? [{kind:'next-day', index:1, values:tables.days[1]}] : []),
    {kind:'hour', index:hour, values:tables.hours[hour]},
    {kind:'minute', index:minute, values:tables.minutes[minute]},
    {kind:'second', index:second, values:tables.seconds[second]},
  ];
  // Difference of Sampang longitude minus observer longitude (1° = 4 min).
  // Rounded to whole seconds to match the book's seconds table precision.
  const rawLongitudeSeconds = (113.25 - longitude) * 240;
  // Round half away from zero, symmetrically east/west. A 1e-10-second
  // allowance compensates floating-point representation around half seconds;
  // this is an application convention, not a rule stated by the book.
  const longitudeSeconds = Math.sign(rawLongitudeSeconds) * Math.round(Math.abs(rawLongitudeSeconds) + 1e-10);
  const direction = Math.sign(longitudeSeconds), absolute = Math.abs(longitudeSeconds);
  const adjustment = { hours:Math.floor(absolute / 3600), minutes:Math.floor(absolute % 3600 / 60), seconds:absolute % 60 };
  const changes = [tables.hours[adjustment.hours],tables.minutes[adjustment.minutes],tables.seconds[adjustment.seconds]];
  const total = Object.fromEntries(fullFields.map(field => [field,rows.reduce((sum,row)=>sum+(row.values[field] ?? 0),0)]));
  for (const field of angles) total[field] += direction * changes.reduce((sum,row)=>sum+row[field],0);
  for (const field of angles) total[field] = rounded(normalize(total[field],360),4) % 360;
  total.O = rounded(total.O,6);
  total.h = normalize(total.h - 1,7) + 1;
  total.p = normalize(total.p - 1,5) + 1;
  return { input:{year,month,day,hour,minute,second,longitude}, baseYear,remainder, rows, longitudeSeconds, adjustment, result:total };
}
