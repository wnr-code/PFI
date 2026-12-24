// General astronomy field notes are distinct from rukyat verification.
// This records provenance; it does not claim scientific verification.
export function normalizeGeneralObservation(value, now = Date.now()) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const text = (key, max, min = 1) => typeof value[key] === 'string' && value[key].trim().length >= min && value[key].trim().length <= max ? value[key].trim() : '';
  const object = text('object', 120), instrument = text('instrument', 180);
  const weather = text('weather', 100), result = text('result', 300);
  const observedAt = text('observedAt', 40);
  const timestamp = Date.parse(observedAt);
  const latitude = Number(value.latitude), longitude = Number(value.longitude);
  if (!object || !instrument || !weather || !result || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(observedAt) || !Number.isFinite(timestamp) || timestamp < 0 || timestamp > now + 60000 ||
    value.latitude == null || value.longitude == null || String(value.latitude).trim() === '' || String(value.longitude).trim() === '' ||
    !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;
  return { object, instrument, weather, result, observedAt: new Date(timestamp).toISOString(), latitude, longitude };
}
