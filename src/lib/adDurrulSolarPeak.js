/**
 * Ad-Durrul Aniq, Kemenag translation, printed pp. 84 and 96–97.
 * Manual elements: A0/B0/R0/S0 in the book's Earth-radius units;
 * A1/B1/R1/S1 in the same units per hour; TD in decimal ET hours;
 * ΔT in seconds (ET−UT). Returns UT hour and day rollover, not a date.
 * Only the first global peak-time step is implemented: it does not detect
 * an eclipse, classify it, calculate coordinates, contacts, or local visibility.
 */
export function puncakGerhanaMatahariKitab(input = {}) {
  const {A0,B0,A1,B1,R0,R1,S0,S1,TD,deltaT} = input;
  if (![A0,B0,A1,B1,R0,R1,S0,S1,TD,deltaT].every(Number.isFinite) || TD < 0 || TD > 24 || Math.abs(deltaT) > 86400 || R0 <= 0) {
    throw new RangeError('Elemen harus berupa angka; TD 0–24 jam, R0 positif, dan ΔT antara −86400 hingga 86400 detik.');
  }
  const n = Math.hypot(A1, B1), m = Math.hypot(A0, B0);
  if (n < 1e-10) throw new RangeError('Gerak bayangan terlalu kecil untuk menentukan waktu puncak.');
  const angle = (a,b) => ((Math.atan2(a,b)*180/Math.PI)%360+360)%360;
  const M = m === 0 ? null : angle(A0,B0), N = angle(A1,B1);
  // Algebraically equivalent to −m cos(M−N)/n, including m=0.
  const tm = m === 0 ? 0 : -(A0*A1+B0*B1)/(n*n);
  const utHours = TD+tm-deltaT/3600;
  const R=R0+R1*tm, S=S0+S1*tm;
  if (![tm,utHours,R,S].every(Number.isFinite) || R <= 0 || Math.abs(tm)>24) throw new RangeError('Elemen menghasilkan puncak di luar rentang lembar ini atau nilai penumbra tidak valid.');
  // Round once before splitting, so 23:59:59.999 rolls into the next day.
  const totalHundredths = Math.round(utHours*360000);
  const dayOffset = Math.floor(totalHundredths/8640000);
  const inDay = totalHundredths-dayOffset*8640000;
  const h = Math.floor(inDay/360000), min = Math.floor(inDay%360000/6000), sec = (inDay%6000)/100;
  const time = `${String(h).padStart(2,'0')}:${String(min).padStart(2,'0')}:${sec.toFixed(2).padStart(5,'0')}`;
  return {M,m,N,n,tm,utHours,dayOffset,time,R,S};
}
