// Browser geolocation is independent of the user's account or saved catalogue site.
export function validDeviceCoordinates(coords) {
  return coords && Number.isFinite(coords.latitude) && coords.latitude >= -90 && coords.latitude <= 90
    && Number.isFinite(coords.longitude) && coords.longitude >= -180 && coords.longitude <= 180;
}

export function deviceLocation(geolocation = globalThis.navigator?.geolocation, secure = globalThis.isSecureContext !== false) {
  if (!secure) return Promise.reject(new Error('GPS browser memerlukan HTTPS atau localhost. Buka situs melalui koneksi aman.'));
  if (!geolocation?.getCurrentPosition) return Promise.reject(new Error('Browser ini tidak mendukung lokasi perangkat. Gunakan koordinat manual.'));
  if (globalThis.document?.permissionsPolicy?.allowsFeature?.('geolocation') === false || globalThis.document?.featurePolicy?.allowsFeature?.('geolocation') === false) return Promise.reject(new Error('Akses lokasi diblokir oleh kebijakan halaman/iframe. Buka situs PFI langsung di tab browser.')); 
  const request = (highAccuracy) => new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(({ coords }) => {
      if (!validDeviceCoordinates(coords)) reject(new Error('Koordinat perangkat tidak valid. Coba lagi atau isi manual.'));
      else resolve(coords);
    }, reject, { enableHighAccuracy: highAccuracy, timeout: highAccuracy ? 12000 : 10000, maximumAge: 30000 });
  });
  return request(true).catch(async (error) => {
    // A denied permission cannot be fixed by a second request.
    if (error.code === 1 || ![2, 3].includes(error.code)) throw error;
    return request(false);
  }).catch((error) => {
    if (error.code === 1) throw new Error('Izin lokasi ditolak oleh browser atau perangkat. Aktifkan Lokasi perangkat, ubah izin Lokasi situs PFI menjadi Izinkan (ikon gembok di alamat), lalu muat ulang. Jika dibuka dalam aplikasi lain, coba tab browser langsung. Atau isi koordinat manual.');
    if (error.code === 2) throw new Error('Posisi tidak tersedia. Aktifkan layanan lokasi perangkat, atau isi manual.');
    if (error.code === 3) throw new Error('Pencarian GPS terlalu lama. Coba di area terbuka, atau isi manual.');
    throw error;
  });
}
