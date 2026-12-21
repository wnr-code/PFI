import { pilihPengamatanKitab } from './adDurrulObservation.js';
import { horizonHilalKitab } from './adDurrulHorizon.js';

// A traceable convenience chain; does not change the hybrid main calculation.
// All inputs refer to the same observation site and fixed time-zone offset.
export function rangkaianHilalKitab(input) {
  const observation = pilihPengamatanKitab(input);
  const horizon = horizonHilalKitab({motion:observation.motion.result, latitude:input.latitude, longitude:input.longitude, elevation:input.elevation});
  return {observation, horizon};
}
