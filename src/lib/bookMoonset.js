// The printed Syakban 1434 example leaves muktsul and moonset blank when
// hc > 0 but hc′ < 0 (pp. 28–30). It states no general cutoff. Keep the
// arithmetic available, but do not present it as a reliable moonset there.
// Also applies to previously saved results without altering their stored data.
export function bookMoonsetUncertain(k) {
  return !!k && k.muktsulApplicable === true && Number.isFinite(k.topocentricAltitude) && k.topocentricAltitude <= 0;
}
