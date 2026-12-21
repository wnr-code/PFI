// An idealized circular disc: the elliptical terminator produces a projected
// illuminated fraction k. The side is a diagram convention, not local sky orientation.
export function moonPhaseShape(illumination, angle) {
  if (!Number.isFinite(illumination) || illumination < 0 || illumination > 100 || !Number.isFinite(angle)) return null;
  const k = illumination / 100;
  const phase = ((angle % 360) + 360) % 360;
  const waxing = phase < 180;
  if (k === 0) return { kind: 'dark', waxing };
  if (k === 1) return { kind: 'full', waxing };
  const rx = Math.abs(2*k-1)*50;
  // Outer right limb, then the terminator back to the top. A zero-width
  // ellipse is a straight diameter at half illumination.
  const terminator = rx < 1e-10 ? 'L 0 -50' : `A ${rx} 50 0 0 ${k < .5 ? 0 : 1} 0 -50`;
  return { kind: 'partial', waxing, path: `M 0 -50 A 50 50 0 0 1 0 50 ${terminator} Z` };
}

// Simulator accepts a local civil minute with the selected site's fixed offset.
// Explicit bounds keep the UI in a modern period, not a claim about the model.
export function moonSimulationInstant(day, time, offset) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time) || !Number.isFinite(offset) || Math.abs(offset)>14) return null;
  const [y,m,d] = day.split('-').map(Number), [h,min] = time.split(':').map(Number);
  if (y<1900 || y>2100 || h>23 || min>59) return null;
  const utc=Date.UTC(y,m-1,d,h,min);
  const check=new Date(utc);
  if (check.getUTCFullYear()!==y || check.getUTCMonth()!==m-1 || check.getUTCDate()!==d) return null;
  return new Date(utc-offset*3600000);
}
