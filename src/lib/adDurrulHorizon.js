import { dataMatahariBulanKitab } from './adDurrulHilal.js';
import { nurulHilalAdDurrul } from './adDurrul.js';
import { bookAzimuthDifference } from './angles.js';

const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;
const sin = d => Math.sin(rad(d));
const cos = d => Math.cos(rad(d));
const tan = d => Math.tan(rad(d));
const clamp = n => Math.max(-1, Math.min(1, n));
const norm = n => ((n % 360) + 360) % 360;
const signed = n => norm(n + 180) - 180;

// North/east components of the horizontal unit vector. At zenith/nadir
// both vanish, so azimuth and the book's azimuth-dependent terms are undefined.
export function azimuthHorizonKitab(latitude, declination, hourAngle) {
  if (![latitude, declination, hourAngle].every(Number.isFinite) || Math.abs(latitude)>90 || Math.abs(declination)>90) throw new RangeError('Koordinat untuk azimut tidak valid.');
  if (Math.abs(latitude)===90) throw new RangeError('Azimut tidak terdefinisi di kutub geografis tanpa acuan meridian.');
  const north = cos(latitude)*sin(declination)-sin(latitude)*cos(declination)*cos(hourAngle);
  const east = -cos(declination)*sin(hourAngle);
  if (Math.hypot(north,east)<1e-12) throw new RangeError('Azimut tidak terdefinisi di zenit atau nadir.');
  return norm(deg(Math.atan2(east,north)));
}

// Ad-Durrul Aniq printed pp. 25–29, 41–43: a worksheet evaluated with
// book motion at the estimated local mean sunset, not a modern ephemeris.
// Solar hm and GM are the book's recomputed sunset geometry. The input ST
// and other motion must refer to the same approximate sunset and longitude.
export function horizonHilalKitab({motion, latitude, longitude, elevation} = {}) {
  if (!motion || !Number.isFinite(motion.ST) || motion.ST < 0 || motion.ST >= 360 ||
      !Number.isFinite(latitude) || latitude <= -90 || latitude >= 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
      !Number.isFinite(elevation) || elevation < 0 || elevation > 9000) {
    throw new RangeError('ST, lintang, bujur, atau elevasi tidak valid.');
  }
  const data = dataMatahariBulanKitab(motion);
  const sdSun = (15 / 60 + 59.63 / 3600) / data.solarDistanceAU;
  const dip = (1.76 / 60) * Math.sqrt(elevation);
  const hm = -(sdSun + 34.5 / 60 + dip);
  const cosGm = -tan(latitude)*tan(data.solarDeclination) + sin(hm)/(cos(latitude)*cos(data.solarDeclination));
  // A tangent at noon/midnight is not a descending sunset crossing.
  // Reject the numerical boundary consistently with ghurubWasatyKitab.
  if (!Number.isFinite(cosGm) || Math.abs(cosGm) >= 1-1e-12) throw new RangeError('Ghurub tidak tersedia atau tepat pada batas singgung untuk lokasi dan data tersebut.');
  const gm = deg(Math.acos(cosGm));
  const e = signed(motion.S - data.solarRightAscension) / 15;
  const sunsetLmtHours = 12 + gm/15 - e;
  // North=0°, east=90°; do not assign an arbitrary azimuth at zenith/nadir.
  const azSun = azimuthHorizonKitab(latitude, data.solarDeclination, gm);
  const gc = norm(motion.ST - data.lunarRightAscension + longitude);
  const hc = deg(Math.asin(clamp(sin(latitude)*sin(data.lunarDeclination)+cos(latitude)*cos(data.lunarDeclination)*cos(gc))));
  const azMoon = azimuthHorizonKitab(latitude, data.lunarDeclination, gc);
  const azimuthComparison = bookAzimuthDifference(azMoon, azSun);
  const z = azimuthComparison.raw;
  const hp = deg(Math.asin(clamp(6378.14/data.lunarDistanceKm)));
  const parallax = hp*cos(hc);
  const afterParallax = hc-parallax;
  // Source says positive vs negative, not the exact zero case; refuse ambiguity.
  if (Math.abs(afterParallax) < 1e-10) throw new RangeError('Koreksi hc−P tepat nol tidak ditentukan pada sumber.');
  const corrected = afterParallax > 0;
  const refraction = corrected ? 0.0167/tan(hc+7.31/(hc+4.4)) : null;
  const sdMoon = 0.272476*hp;
  const hcPrime = corrected ? afterParallax+refraction+dip-sdMoon : afterParallax;
  const separation = altitude => deg(Math.acos(clamp(sin(altitude)*sin(hm)+cos(altitude)*cos(hm)*cos(z))));
  const elongation = separation(hc);
  const elongationBook = separation(hcPrime);
  const illumination = nurulHilalAdDurrul({elongation,lunarAnomaly:motion.A,solarAnomaly:motion.m});
  const y = hc-hm;
  const angularDistance = deg(Math.acos(clamp(cos(z)*cos(y))));
  return {data,sdSun,dip,hm,gm,e,sunsetLmtHours,azSun,gc,hc,azMoon,z,azimuthComparison,hp,parallax,afterParallax,corrected,refraction,sdMoon,hcPrime,elongation,elongationBook,illumination,y,angularDistance};
}
