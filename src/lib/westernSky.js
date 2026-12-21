/**
 * Schematic western-horizon projection. Azimuth is measured clockwise from north.
 * Plot only the visible 240–300° sector and non-negative apparent altitudes.
 * Percentages match the horizon at 8% and the upper plotting edge at 92%.
 * This is a rectangular display, not an optical field of view or visibility test.
 */
export function projectWesternSky(position) {
  const { az, alt } = position ?? {};
  if (!Number.isFinite(az) || !Number.isFinite(alt) || az < 240 || az > 300 || alt < 0 || alt > 90) return null;
  return { left: 10 + (az - 240) / 60 * 80, bottom: 8 + alt / 90 * 84 };
}
