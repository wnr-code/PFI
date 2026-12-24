// Terjemah al-Durru al-Aniq, Kemenag RI 2025, hlm. cetak 14–15
// (PDF pages 23–24): approximate ΔT in seconds, NOT observed ΔT.
// The historical date convention is not established here: callers must supply
// an already-resolved Gregorian date, and must not use this to convert book dates.
export function deltaTAdDurrul({ year, month, day }) {
  if (![year, month, day].every(Number.isInteger) || month < 1 || month > 12 || day < 1 || day > 31) throw new RangeError('Tanggal Masehi tidak valid.');
  const days = [31, ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > days[month - 1]) throw new RangeError('Tanggal Masehi tidak valid.');
  const tm = year + (month - 1) / 12 + day / 365;
  let t, seconds, interval;
  if (tm <= -500) { interval = '≤−500'; t = tm / 100 - 18.2; seconds = -20 + 32 * t ** 2; }
  else if (tm <= 500) { interval = '−500..500'; t = tm / 100; seconds = 10583.6 - 1014.41*t + 33.78311*t**2 - 5.952053*t**3 - 0.1798452*t**4 + 0.022174192*t**5 + 0.0090316521*t**6; }
  else if (tm <= 1600) { interval = '500..1600'; t = tm / 100 - 10; seconds = 1574.2 - 556.01*t + 71.23472*t**2 + 0.319781*t**3 - 0.8503463*t**4 - 0.005050998*t**5 + 0.0083572073*t**6; }
  else if (tm <= 1700) { interval = '1600..1700'; t = tm - 1600; seconds = 120 - 0.9808*t - 0.01532*t**2 + t**3/7129; }
  else if (tm <= 1800) { interval = '1700..1800'; t = tm - 1700; seconds = 8.83 + 0.1603*t - 0.0059285*t**2 + 0.00013336*t**3 - t**4/1174000; }
  else if (tm <= 1860) { interval = '1800..1860'; t = tm - 1800; seconds = 13.72 - 0.332447*t + 0.0068612*t**2 + 0.0041116*t**3 - 0.00037436*t**4 + 0.0000121272*t**5 - 0.0000001699*t**6 + 0.000000000875*t**7; }
  else if (tm <= 1900) { interval = '1860..1900'; t = tm - 1860; seconds = 7.62 + 0.5737*t - 0.251754*t**2 + 0.01680668*t**3 - 0.0004473624*t**4 + t**5/233174; }
  else if (tm <= 1920) { interval = '1900..1920'; t = tm - 1900; seconds = -2.79 + 1.494119*t - 0.0598939*t**2 + 0.0061966*t**3 - 0.000197*t**4; }
  else if (tm <= 1941) { interval = '1920..1941'; t = tm - 1920; seconds = 21.2 + 0.84493*t - 0.0761*t**2 + 0.0020936*t**3; }
  else if (tm <= 1961) { interval = '1941..1961'; t = tm - 1950; seconds = 29.07 + 0.407*t - t**2/233 + t**3/2547; }
  else if (tm <= 1986) { interval = '1961..1986'; t = tm - 1975; seconds = 45.45 + 1.067*t - t**2/260 - t**3/718; }
  else if (tm <= 2005) { interval = '1986..2005'; t = tm - 2000; seconds = 63.86 + 0.3345*t - 0.060374*t**2 + 0.0017275*t**3 + 0.000651814*t**4 + 0.00002373599*t**5; }
  else if (tm <= 2050) { interval = '2005..2050'; t = tm - 2000; seconds = 62.92 + 0.32217*t + 0.005589*t**2; }
  else if (tm <= 2150) { interval = '2050..2150'; t = (tm - 1820)/100; seconds = -20 + 32*t**2 - 0.5628*(2150 - tm); }
  else { interval = '>2150'; t = (tm - 1820)/100; seconds = -20 + 32*t**2; }
  if (!Number.isFinite(seconds)) throw new RangeError('ΔT tidak terdefinisi.');
  return { seconds, tm, t, interval, source: 'Terjemah al-Durru al-Aniq hlm. 14–15', estimated: true };
}

// Only modern rows whose printed date can safely be interpreted as Gregorian.
export function bookDeltaTForDateTD(dateTD) {
  if (typeof dateTD !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateTD) || dateTD < '1582-10-15') throw new RangeError('Kalender tanggal tabel historis belum dipastikan. Isi ΔT dari sumber yang ditelaah.');
  return deltaTAdDurrul({year:Number(dateTD.slice(0,4)),month:Number(dateTD.slice(5,7)),day:Number(dateTD.slice(8,10))});
}
