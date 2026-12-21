import { AstroTime } from 'astronomy-engine';
import tables from './data/ad-durrul-ijtima.json' with { type: 'json' };
import illuminationTable from './data/ad-durrul-nurul-qamar.json' with { type: 'json' };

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

// Nurul Qamar: tabel persentase pada hlm. 256. Bukan fraksi fase modern.
// A dan m harus berasal dari data hilal pada waktu pengamatan (hlm. 18–19),
// bukan dari argumen ijtimak. Semua sudut input dan output dalam derajat.
export function nurulHilalAdDurrul({ elongation, lunarAnomaly, solarAnomaly } = {}) {
  if (!Number.isFinite(elongation) || elongation < 0 || elongation > 180 ||
      !Number.isFinite(lunarAnomaly) || lunarAnomaly < 0 || lunarAnomaly > 360 ||
      !Number.isFinite(solarAnomaly) || solarAnomaly < 0 || solarAnomaly > 360) {
    throw new RangeError('Elongasi harus 0–180°; anomali A dan m harus 0–360°.');
  }
  const sin = (angle) => Math.sin(angle * Math.PI / 180);
  const rawAngle = 180 - elongation - 0.1468 * ((1 - 0.0549 * sin(lunarAnomaly)) / (1 - 0.0167 * sin(solarAnomaly))) * sin(elongation);
  if (rawAngle < -1e-10 || rawAngle > 180 + 1e-10) throw new RangeError('Sudut fase di luar cakupan tabel Nurul Qamar.');
  const phaseAngle = Math.max(0, Math.min(180, rawAngle));
  const lower = Math.floor(phaseAngle), upper = Math.min(180, lower + 1);
  const fraction = phaseAngle - lower;
  const percent = illuminationTable.percent[lower] + fraction * (illuminationTable.percent[upper] - illuminationTable.percent[lower]);
  return { phaseAngle, percent, lower, upper, lowerPercent: illuminationTable.percent[lower], upperPercent: illuminationTable.percent[upper], fraction };
}
