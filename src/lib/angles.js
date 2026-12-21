// Round once before decomposing to avoid output such as 12° 59′ 60.00″.
export function dmsParts(value) {
  if (!Number.isFinite(value)) return null;
  const total = Math.round(Math.abs(value) * 360000);
  const degrees = Math.floor(total / 360000);
  const remainder = total % 360000;
  return {negative: value < 0 && total > 0, degrees, minutes: Math.floor(remainder / 6000), seconds: (remainder % 6000) / 100};
}
export function formatDms(value) {
  const p=dmsParts(value);
  if (!p) return '—';
  return `${p.negative?'−':''}${p.degrees}° ${String(p.minutes).padStart(2,'0')}′ ${p.seconds.toFixed(2).padStart(5,'0')}″`;
}

// Ad-Durrul Aniq p. 28 explicitly defines z as azc − azm. Keep that
// unwrapped value separate from a circular shortest difference; the source
// does not specify how its north/south wording applies across the 0° seam.
export function bookAzimuthDifference(moonAzimuth, sunAzimuth) {
  if (![moonAzimuth,sunAzimuth].every(Number.isFinite) || moonAzimuth < 0 || moonAzimuth >= 360 || sunAzimuth < 0 || sunAzimuth >= 360) throw new RangeError('Azimut harus dalam rentang 0–kurang dari 360 derajat.');
  const raw = moonAzimuth - sunAzimuth;
  const wrapped = ((raw + 540) % 360) - 180;
  const shortest = Math.abs(Math.abs(wrapped)-180)<1e-12 ? null : wrapped;
  return {raw,shortest,bookPosition:raw<0?'south':raw>0?'north':null,crossesSeam:Math.abs(raw)>180};
}
