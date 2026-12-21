import { AstroTime } from 'astronomy-engine';
import tables from './data/ad-durrul-ijtima.json' with { type: 'json' };

const normalize = (x) => ((x % 360) + 360) % 360;
const round4 = (x) => Math.sign(x) * Math.round((Math.abs(x) + Number.EPSILON) * 10000) / 10000;

// Interpolasi antar derajat; tabel sudah menyertakan tanda untuk seluruh lingkaran.
// Sumber: terjemah Ad-Durrul Aniq hlm. 11 dan tabel hlm. 227–231.
export function interpolateTadil(tableIndex, argument) {
  if (!Number.isInteger(tableIndex) || tableIndex < 0 || tableIndex >= 8 || !Number.isFinite(argument)) throw new Error('Argumen ta’dil tidak valid.');
  const x = normalize(argument), lower = Math.floor(x), fraction = x - lower;
  const values = tables.corrections[tableIndex];
  return values[lower] + (values[lower + 1] - values[lower]) * fraction;
}

// Tahun dan bulan adalah bulan Hijriah yang BERAKHIR, bukan bulan target.
// Tabel tahun hlm. 224–226; hasil AM = hari Julian astronomi + 0,5 (hlm. 8–11).
export function ijtimaAdDurrul(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('Tahun atau bulan Hijriah tidak valid.');
  const baseYear = Math.floor(year / 30) * 30;
  const remainder = year - baseYear;
  const majmuah = tables.years[String(baseYear)], mabsuthah = tables.yearOffsets[String(remainder)], monthly = tables.months[month - 1];
  if (!majmuah || !mabsuthah || !monthly) throw new RangeError('Tahun di luar cakupan tabel ijtimak kitab.');
  const sum = majmuah.map((value, index) => value + mabsuthah[index] + monthly[index]);
  const [alamah, f, lunarAnomaly, solarAnomaly] = [sum[0], ...sum.slice(1).map(normalize)];
  const argumentsDegrees = [solarAnomaly, 2 * solarAnomaly, lunarAnomaly, 2 * lunarAnomaly, solarAnomaly + lunarAnomaly, solarAnomaly - lunarAnomaly, 2 * f, 2 * f - lunarAnomaly].map(normalize);
  // Contoh kitab mencatat hasil interpolasi masing-masing ta’dil pada 4 desimal hari.
  const corrections = argumentsDegrees.map((argument, index) => round4(interpolateTadil(index, argument)));
  const correctionDays = corrections.reduce((sum, value) => sum + value, 0);
  const adjusted = alamah + correctionDays + 0.5;
  // ET kitab didekati TT; ΔT Astronomy Engine menghasilkan UT, yang didekati sebagai UTC.
  const time = AstroTime.FromTerrestrialTime(adjusted - 2451545.5);
  return { year, month, baseYear, remainder, alamah, f, lunarAnomaly, solarAnomaly, arguments: argumentsDegrees, corrections, correctionDays, adjusted, utc: time.date.toISOString(), julianDayTT: adjusted - 0.5, deltaTSeconds: (time.tt - time.ut) * 86400, timeScale: 'ET didekati TT; UT≈UTC dengan model ΔT Astronomy Engine' };
}
