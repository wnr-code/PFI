// Auto-fill only when the browser has already granted this origin location access.
// Never trigger a permission prompt just because a page mounted.
export function onGrantedLocation(callback, permissions = globalThis.navigator?.permissions) {
  if (!permissions?.query) return () => {};
  let active = true;
  let status;
  let previous;
  const check = () => {
    if (!active || !status) return;
    const state = status.state;
    if (state === 'granted' && previous !== 'granted') callback();
    previous = state;
  };
  Promise.resolve().then(() => permissions.query({ name: 'geolocation' })).then(result => {
    if (!active) return;
    status = result;
    status.addEventListener?.('change', check);
    if (!status.addEventListener) status.onchange = check;
    check();
  }).catch(() => {});
  return () => {
    active = false;
    status?.removeEventListener?.('change', check);
    if (status && !status.removeEventListener) status.onchange = null;
  };
}
