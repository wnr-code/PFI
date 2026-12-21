import data from './data/ad-durrul-hilal-corrections.json' with { type: 'json' };

const normalize = value => ((value % 360) + 360) % 360;
const round = (value, places) => Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * 10 ** places) / 10 ** places;

// Printed pp. 246–256: linear interpolation between degree columns.
export function interpolateHilalCorrection(name, argument) {
  if (!Object.hasOwn(data.tables, name) || !Number.isFinite(argument)) throw new RangeError('Tabel atau argumen koreksi hilal tidak valid.');
  const degree = normalize(argument), lower = Math.floor(degree);
  const values = data.tables[name];
  return values[lower] + (values[lower + 1] - values[lower]) * (degree - lower);
}

// Initial book-table values at observation time, NOT the conjunction arguments.
// Units S,m,M,A,N,D,O: degrees; R: AU, r: km. Printed pp. 25–27, 40–42.
export function dataMatahariBulanKitab({ S, m, M, A, N, D, O } = {}) {
  for (const value of [S, m, M, A, N, D]) {
    if (!Number.isFinite(value) || value < 0 || value >= 360) throw new RangeError('S, m, M, A, N dan D harus 0 sampai kurang dari 360 derajat.');
  }
  if (!Number.isFinite(O) || O < 0 || O > 90) throw new RangeError('Kemiringan ekliptika O harus 0–90 derajat.');
  const definitions = {
    S1:m, S2:2*m, R1:m, R2:2*m,
    M1:A, M2:2*D-A, M3:2*D, M4:2*A, M5:m, M6:2*N, M7:2*D-2*A, M8:2*D-m-A, M9:2*D+A,
    B1:N, B2:A+N, B3:A-N, B4:2*D-N,
    r1:A, r2:2*D-A, r3:2*D, r4:2*A,
  };
  const corrections = Object.fromEntries(Object.entries(definitions).map(([name, argument]) => [name, {
    argument: normalize(argument), value: round(interpolateHilalCorrection(name, argument), name.startsWith('R') ? 5 : 4),
  }]));
  const sum = names => names.reduce((total, name) => total + corrections[name].value, 0);
  const solarLongitude = normalize(S + sum(['S1','S2']));
  const solarDistanceAU = 1.00014 + sum(['R1','R2']);
  const lunarLongitude = normalize(M + sum(['M1','M2','M3','M4','M5','M6','M7','M8','M9']));
  const lunarLatitude = sum(['B1','B2','B3','B4']);
  const lunarDistanceKm = 385000.56 + sum(['r1','r2','r3','r4']);
  const rad = degrees => degrees * Math.PI / 180, deg = radians => radians * 180 / Math.PI;
  // Equatorial Cartesian components avoid tan(beta) and reveal the pole,
  // where right ascension is mathematically undefined.
  const equatorial = (longitude, latitude) => {
    const l=rad(longitude), b=rad(latitude), o=rad(O);
    const x=Math.cos(b)*Math.cos(l);
    const y=Math.cos(b)*Math.sin(l)*Math.cos(o)-Math.sin(b)*Math.sin(o);
    const z=Math.sin(b)*Math.cos(o)+Math.cos(b)*Math.sin(l)*Math.sin(o);
    if (Math.hypot(x,y)<1e-12) throw new RangeError('Asensio rekta tidak terdefinisi di kutub langit.');
    return {declination:deg(Math.asin(Math.max(-1,Math.min(1,z)))),rightAscension:normalize(deg(Math.atan2(y,x)))};
  };
  const sun=equatorial(solarLongitude,0), moon=equatorial(lunarLongitude,lunarLatitude);
  const solarDeclination=sun.declination, solarRightAscension=sun.rightAscension;
  const lunarDeclination=moon.declination, lunarRightAscension=moon.rightAscension;
  return { input:{S,m,M,A,N,D,O}, corrections, solarLongitude, solarDistanceAU, solarDeclination, solarRightAscension, lunarLongitude, lunarLatitude, lunarDistanceKm, lunarDeclination, lunarRightAscension };
}
