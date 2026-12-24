/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Calculator, Compass, Crosshair, LocateFixed, Moon, Navigation, Sun, Clock3, MapPin, Info, RotateCcw, Smartphone, Share2 } from 'lucide-react';
import { usePFI } from '../state.jsx';
import { InfoTip } from '../components/InfoTip.jsx';
import { deviceLocation } from '../lib/device-location.js';
import { onGrantedLocation } from '../lib/auto-location.js';
import { shareCalculation } from '../lib/calculation-share.js';
import { go } from '../state.jsx';
import { dmsParts } from '../lib/angles.js';
import { SITES, localTime, lunar, position, prayers, qibla, zlabel, isoDay, clock } from '../lib/astro.js';

const TOOLS = [
  ['kiblat', 'Arah Kiblat', 'Qibla Direction', Navigation],
  ['langit', 'Posisi Langit', 'Sky Position', Crosshair],
  ['salat', 'Waktu Salat', 'Prayer Times', Clock3],
  ['koordinat', 'Koordinat', 'Coordinates', MapPin],
];

const dms = (value, axis) => {
  const number=Number(value), parts=dmsParts(number); if (!parts) return '—';
  const direction = axis === 'lat' ? (number < 0 ? 'LS' : 'LU') : (number < 0 ? 'BB' : 'BT');
  return `${parts.degrees}° ${parts.minutes}′ ${parts.seconds.toFixed(2)}″ ${direction}`;
};
const compassName = (angle, language = 'id') => {
  const names = language === 'en' ? ['North','Northeast','East','Southeast','South','Southwest','West','Northwest'] : ['Utara','Timur Laut','Timur','Tenggara','Selatan','Barat Daya','Barat','Barat Laut'];
  return names[(Math.round(((angle % 360) + 360) % 360 / 45)) % 8];
};

// Smooth along the shortest arc: 359° and 1° are neighbours, not opposites.
export function smoothHeading(current, next, weight = 0.18) {
  const delta = ((next - current + 540) % 360) - 180;
  return ((current + weight * delta) % 360 + 360) % 360;
}

export default function KalkulatorLapangan() {
  const { data, t, lang, tell } = usePFI();
  const initial = SITES.find((item) => item.id === data.site) || SITES[0];
  const [tool, setTool] = useState('kiblat');
  const [compassMode, setCompassMode] = useState('diagram');
  const [heading, setHeading] = useState(null);
  const [sensorState, setSensorState] = useState('idle');
  const [siteId, setSiteId] = useState(initial.id);
  const [coords, setCoords] = useState({ lat: initial.lat, lon: initial.lon, elev: initial.elev, offset: initial.offset });
  const [initialNow] = useState(() => new Date());
  const [date, setDate] = useState(() => isoDay(initialNow, initial));
  const [time, setTime] = useState(() => clock(initialNow, initial));
  const [locating, setLocating] = useState(false);
  const [source, setSource] = useState('catalog');
  const [accuracy, setAccuracy] = useState(null);
  const selected = SITES.find((item) => item.id === siteId);
  const location = { ...(selected || initial), ...coords, lat: Number(coords.lat), lon: Number(coords.lon), elev: Number(coords.elev), offset: Number(coords.offset), source, accuracy };
  const coordinatesFilled = ['lat','lon','elev'].every(key => String(coords[key] ?? '').trim() !== '');
  const locationValid = coordinatesFilled && Number.isFinite(location.lat) && location.lat >= -90 && location.lat <= 90 && Number.isFinite(location.lon) && location.lon >= -180 && location.lon <= 180 && Number.isFinite(location.elev) && location.elev >= -500 && location.elev <= 10000 && [7,8,9].includes(location.offset);
  const dateCheck = new Date(`${date}T00:00:00Z`);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(dateCheck.getTime()) && dateCheck.toISOString().slice(0, 10) === date;
  const timeValid = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const valid = locationValid && dateValid && timeValid;
  const safeLocation = valid ? location : initial;
  const instant = useMemo(() => localTime(valid ? date : '2026-01-01', valid ? time : '00:00', safeLocation), [valid, date, time, safeLocation.lat, safeLocation.lon, safeLocation.elev, safeLocation.offset]);
  const qiblaResult = useMemo(() => qibla(safeLocation), [safeLocation.lat, safeLocation.lon]);
  const sky = useMemo(() => ({ sun: position('Sun', instant, safeLocation), moon: position('Moon', instant, safeLocation), phase: lunar(instant) }), [instant, safeLocation.lat, safeLocation.lon, safeLocation.elev]);
  const prayerRows = useMemo(() => prayers(valid ? date : '2026-01-01', safeLocation), [valid, date, safeLocation.lat, safeLocation.lon, safeLocation.elev, safeLocation.offset]);
  const liveDelta = heading === null || qiblaResult.angle === null ? null : ((qiblaResult.angle - heading + 540) % 360) - 180;
  const aligned = liveDelta !== null && Math.abs(liveDelta) <= 3;

  useEffect(() => {
    if (compassMode !== 'live' || sensorState !== 'active') return undefined;
    const orient = (event) => {
      let next = Number.isFinite(event.webkitCompassHeading) ? event.webkitCompassHeading : (event.absolute && Number.isFinite(event.alpha) ? 360 - event.alpha : null);
      if (next === null) return;
      const screenAngle = window.screen?.orientation?.angle || window.orientation || 0;
      next = (next + Number(screenAngle) + 360) % 360;
      setHeading((current) => current === null ? next : (smoothHeading(current, next)));
    };
    window.addEventListener('deviceorientationabsolute', orient, true);
    window.addEventListener('deviceorientation', orient, true);
    return () => { window.removeEventListener('deviceorientationabsolute', orient, true); window.removeEventListener('deviceorientation', orient, true); };
  }, [compassMode, sensorState]);

  const startLiveCompass = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) { setSensorState('unavailable'); return; }
    try {
      if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
        const permission = await window.DeviceOrientationEvent.requestPermission();
        if (permission !== 'granted') { setSensorState('denied'); return; }
      }
      setHeading(null); setSensorState('active'); setCompassMode('live');
    } catch { setSensorState('denied'); }
  };

  const markManual = (next) => { setSource('manual'); setAccuracy(null); setSiteId('custom'); setCoords(next); };
  const chooseSite = (id) => { const found = SITES.find((item) => item.id === id); setSiteId(id); setSource(found ? 'catalog' : 'manual'); setAccuracy(null); if (found) setCoords({ lat: found.lat, lon: found.lon, elev: found.elev, offset: found.offset }); };
  const resetLocation = () => { setSiteId(initial.id); setSource('catalog'); setAccuracy(null); setCoords({ lat: initial.lat, lon: initial.lon, elev: initial.elev, offset: initial.offset }); };
  const locate = () => {
    setLocating(true);
    deviceLocation().then((gps) => {
      setSiteId('custom'); setSource('gps'); setAccuracy(Number.isFinite(gps.accuracy) ? Math.round(gps.accuracy) : null);
      setCoords((current) => ({ ...current, lat: Number(gps.latitude.toFixed(6)), lon: Number(gps.longitude.toFixed(6)), elev: Number.isFinite(gps.altitude) ? Math.round(gps.altitude) : '', offset: [7, 8, 9].includes(-new Date().getTimezoneOffset() / 60) ? -new Date().getTimezoneOffset() / 60 : current.offset }));
      tell(Number.isFinite(gps.altitude) ? t('Koordinat perangkat diterapkan. Periksa elevasi dan zona waktu.', 'Device coordinates applied. Check elevation and time zone.') : t('Koordinat diterapkan. Elevasi tidak diketahui; isi elevasi sebelum menghitung.', 'Coordinates applied. Elevation is unknown; enter elevation before calculating.'));
    }).catch(error => tell(error.message)).finally(() => setLocating(false));
  };

  useEffect(() => onGrantedLocation(locate), []);

  const publishResult = () => {
    const title = `${TOOLS.find(([id]) => id === tool)?.[1]} · ${selected?.city || 'Lokasi khusus'}`;
    const rows = tool === 'kiblat' ? [`Arah kiblat ${qiblaResult.angle === null ? 'tidak terdefinisi' : `${qiblaResult.angle.toFixed(2)}°`}`, `Jarak ${Math.round(qiblaResult.km)} km`]
      : tool === 'langit' ? [`Matahari: tinggi ${sky.sun.alt.toFixed(2)}°, azimut ${sky.sun.az.toFixed(2)}°`, `Bulan: tinggi ${sky.moon.alt.toFixed(2)}°, azimut ${sky.moon.az.toFixed(2)}°`, `Iluminasi ${sky.phase.illumination.toFixed(1)}%, elongasi ${sky.phase.elongation.toFixed(2)}°`]
      : tool === 'salat' ? prayerRows.map(([id,,value]) => `${id}: ${value ? clock(value, location) : '—'}`)
      : [`Lintang ${location.lat}, bujur ${location.lon}`, `Elevasi ${location.elev} m`];
    const body = `Hasil perhitungan (simulasi, bukan pengamatan terverifikasi).\n${title}\nTanggal ${date}, waktu ${time}, UTC${location.offset >= 0 ? '+' : ''}${location.offset}.\nKoordinat ${location.lat}, ${location.lon}; elevasi ${location.elev} m (${source === 'gps' ? 'GPS perangkat' : source === 'catalog' ? 'katalog' : 'manual'}).\n${rows.join('\n')}\nPeriksa parameter, metode, dan sumber lokasi sebelum digunakan.`;
    const category = { kiblat:'arah-kiblat', langit:'observasi-langit', salat:'waktu-salat', koordinat:'ilmu-falak' }[tool];
    if (shareCalculation(title, body, category)) go('komunitas'); else tell(t('Tidak dapat menyiapkan draf. Coba lagi.', 'Could not prepare draft. Try again.'));
  };

  return <div className="page-wrap field-calculator-page page-enter">
    <header className="science-page-head page-head"><div><div className="eyebrow"><i />{t('PERALATAN LAPANGAN', 'FIELD TOOLS')}</div><h1>{t('Kalkulator Falaq', 'Falaq calculator')}</h1><p>{t('Perhitungan praktis arah kiblat, posisi Matahari–Bulan, waktu salat, dan koordinat untuk membantu kegiatan lapangan.', 'Practical Qibla, Sun–Moon position, prayer time, and coordinate calculations for field activities.')}</p></div><span className="method-badge"><Calculator size={16}/>{t('Bisa digunakan offline', 'Works offline')}</span></header>

    <p className="field-tool-intro">{t('Pilih alat sesuai kebutuhan, gunakan lokasi katalog atau GPS, periksa elevasi dan waktu, lalu baca hasil di bawah. Hasil astronomi adalah perhitungan, bukan pengukuran langsung maupun jadwal ibadah resmi.', 'Choose a tool, use a catalogue location or GPS, check elevation and time, then read the result below. Astronomical results are calculations, not direct measurements or official prayer schedules.')}</p>
    <p className="field-time-notice">{t('Tanggal dan waktu awal mengikuti zona lokasi awal. Jika lokasi atau zona diubah, periksa kembali tanggal dan waktu yang dimasukkan.', 'The initial date and time use the initial location’s offset. If you change the location or time zone, check the entered date and time again.')}</p>

    <div className="field-tool-tabs" role="tablist" aria-label={t('Pilih kalkulator', 'Choose calculator')}>{TOOLS.map(([id, label, en, Icon]) => <button key={id} role="tab" aria-selected={tool === id} className={tool === id ? 'active' : ''} onClick={() => setTool(id)}><Icon size={17}/><span>{t(label, en)}</span></button>)}</div>

    <p className="field-tool-explainer">{{
      kiblat:t('Diagram kiblat menunjukkan arah utara sejati ke Ka’bah tanpa membaca sensor; aktifkan Kompas Langsung bila ingin mengikuti putaran ponsel.', 'The Qibla diagram shows the true-north bearing to the Kaaba without using the sensor; choose Live Compass to follow phone rotation.'),
      langit:t('Posisi Matahari dan Bulan dihitung untuk tanggal, jam, serta lokasi yang dipilih; bukan hasil pengamatan teleskop.', 'Sun and Moon positions are calculated for the selected date, time and location; not telescope observations.'),
      salat:t('Perkiraan waktu salat astronomis untuk tanggal dan lokasi terpilih. Cocokkan dengan jadwal resmi setempat.', 'Astronomical estimates for the selected date and location. Compare against your local official schedule.'),
      koordinat:t('Menampilkan koordinat yang sedang dipakai. GPS mengikuti lokasi perangkat; koordinat katalog adalah titik acuan, bukan lokasi Anda.', 'Shows coordinates currently in use. GPS follows your device; catalogue coordinates are reference sites, not your location.'),
    }[tool]}</p>
    <section className="card field-location-card"><div className="card-header"><div><span className="section-kicker">{t('LOKASI DAN WAKTU', 'LOCATION AND TIME')}</span><h2>{t('Parameter pengamatan', 'Observation parameters')}</h2><p className="field-source-status"><MapPin size={14}/>{source === 'gps' ? t(`GPS perangkat${accuracy ? ` · akurasi ±${accuracy} m` : ''}`, `Device GPS${accuracy ? ` · ±${accuracy} m accuracy` : ''}`) : source === 'catalog' ? t('Katalog lokasi', 'Location catalogue') : t('Input manual', 'Manual input')}</p></div><div className="field-location-actions"><button className="btn secondary locate-field-btn" onClick={locate} disabled={locating}><LocateFixed size={16}/>{locating ? t('Mencari…', 'Locating…') : t('Gunakan GPS', 'Use GPS')}</button><button className="field-reset" onClick={resetLocation} aria-label={t('Pulihkan lokasi aktif','Restore active location')} title={t('Pulihkan lokasi aktif','Restore active location')}><RotateCcw size={16}/></button></div></div><div className="card-body field-parameter-grid">
      <div className="field"><label htmlFor="field-site">{t('Lokasi tersimpan', 'Saved location')}</label><select id="field-site" value={siteId} onChange={(event) => chooseSite(event.target.value)}><option value="custom">{t('Koordinat khusus', 'Custom coordinates')}</option>{SITES.map((item) => <option key={item.id} value={item.id}>{item.city}, {item.region}</option>)}</select>{selected?.sourceUrl && <small><a href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.sourceName}</a> · {t('Data laporan, verifikasi sebelum pengamatan.','Reported data; verify before observing.')}</small>}{selected?.sourceNote && <small>{t(selected.sourceNote,selected.sourceNoteEn || selected.sourceNote)} {selected.alternateSourceUrl && <a href={selected.alternateSourceUrl} target="_blank" rel="noreferrer">{t('Lihat laporan pembanding','See conflicting report')}</a>}</small>}</div>
      <div className="field"><label htmlFor="field-lat">{t('Lintang', 'Latitude')}</label><input id="field-lat" type="number" step="any" min="-90" max="90" value={coords.lat} onChange={(event) => markManual({ ...coords, lat: event.target.value })}/></div>
      <div className="field"><label htmlFor="field-lon">{t('Bujur', 'Longitude')}</label><input id="field-lon" type="number" step="any" min="-180" max="180" value={coords.lon} onChange={(event) => markManual({ ...coords, lon: event.target.value })}/></div>
      <div className="field"><label htmlFor="field-elev">{t('Elevasi (meter)', 'Elevation (metres)')}</label><input id="field-elev" type="number" min="-500" max="10000" value={coords.elev} onChange={(event) => markManual({ ...coords, elev: event.target.value })}/></div>
      <div className="field"><label htmlFor="field-date">{t('Tanggal', 'Date')}</label><input id="field-date" type="date" value={date} onChange={(event) => setDate(event.target.value)}/></div>
      <div className="field"><label htmlFor="field-time">{t('Waktu lokal', 'Local time')}</label><input id="field-time" type="time" value={time} onChange={(event) => setTime(event.target.value)}/></div>
      <div className="field"><label htmlFor="field-zone">{t('Zona waktu', 'Time zone')}</label><select id="field-zone" value={coords.offset} onChange={(event) => markManual({ ...coords, offset: Number(event.target.value) })}><option value="7">WIB · UTC+7</option><option value="8">WITA · UTC+8</option><option value="9">WIT · UTC+9</option></select></div>
    </div><div className="field-provenance-note"><Info size={15}/><span>{source === 'gps' ? t('Koordinat berasal dari GPS. Jika lintang, bujur, elevasi, atau zona waktu diedit, sumber otomatis berubah menjadi Manual.', 'Coordinates come from GPS. Editing latitude, longitude, elevation, or time zone automatically changes the source to Manual.') : t('Nilai koordinat dapat diisi manual atau diambil dari GPS. Pastikan zona waktu sesuai lokasi.', 'Coordinates can be entered manually or acquired by GPS. Make sure the time zone matches the location.')}</span></div>{!valid&&<div className="field-validation-error" role="alert"><AlertTriangle size={17}/>{t('Lengkapi tanggal, waktu, lintang, bujur, elevasi, dan zona waktu dengan nilai yang valid agar hasil dapat dihitung.','Enter a valid date, time, latitude, longitude, elevation, and time zone to calculate results.')}</div>}</section>

    {valid && <div className="field-share-action">{data.account ? <button type="button" className="btn secondary" onClick={publishResult}><Share2 size={16}/>{t('Terbitkan hasil ke Komunitas', 'Publish result to Community')}</button> : <p>{t('Hasil publik adalah simulasi. Masuk untuk menyiapkan kiriman hasil perhitungan.', 'Public results are simulations. Sign in to prepare a calculation post.')}</p>}</div>}
    {valid && tool === 'kiblat' && qiblaResult.angle === null && <div className="field-warning" role="status"><Info size={16}/>{qiblaResult.reason==='geographic-pole'?t('Arah terhadap utara sejati tidak memiliki acuan tunggal tepat di kutub geografis. Jarak dihitung dengan model Bumi bola.','Bearing relative to true north has no unique reference exactly at a geographic pole. Distance uses a spherical Earth model.'):t('Arah kiblat tidak terdefinisi pada titik Ka’bah atau antipodanya. Jarak memakai model Bumi bola.', 'Qibla direction is undefined at the Kaaba or its antipode. Distance uses a spherical Earth model.')}</div>}
    {valid && tool === 'kiblat' && qiblaResult.angle !== null && <><section className="qibla-mode-switch" aria-label={t('Mode kompas kiblat','Qibla compass mode')}><div className="pfi-instrument-brand"><img src="/images/pfi-brand.png" alt=""/><span><b>PFI</b><small>{t('Instrumen Kiblat','Qibla Instrument')}</small></span></div><div><button className={compassMode==='live'?'active':''} onClick={startLiveCompass}><Smartphone size={17}/><span><b>{t('Kompas Langsung','Live Compass')}</b><small>{t('Mengikuti sensor ponsel','Follows phone sensor')}</small></span></button><InfoTip title={t('Kalibrasi kompas ponsel','Calibrate your phone compass')} label={t('Cara kalibrasi kompas langsung','How to calibrate the live compass')} closeLabel={t('Tutup panduan kalibrasi','Close calibration guide')}><span className="qibla-calibration-guide"><b>{t('Sebelum mengukur:','Before measuring:')}</b><span>1. {t('Lepaskan casing magnetik dan jauhkan ponsel dari logam, speaker, kendaraan, atau perangkat elektronik.','Remove magnetic cases and keep the phone away from metal, speakers, vehicles, or electronics.')}</span><span>2. {t('Pegang ponsel mendatar, lalu gerakkan perlahan membentuk angka 8 beberapa kali.','Hold the phone flat, then slowly move it in a figure-eight several times.')}</span><span>3. {t('Putar tubuh perlahan dan tunggu hingga jarum terlihat stabil.','Turn your body slowly and wait until the needle appears stable.')}</span><span>4. {t('Bandingkan dengan Diagram Bearing atau acuan utara sejati bila tersedia.','Compare with the Bearing Diagram or a true-north reference when available.')}</span><em>{t('Browser tidak selalu memberikan nilai akurasi magnetometer. Jarum stabil bukan jaminan sensor sudah sepenuhnya akurat.','Browsers do not always provide magnetometer accuracy. A stable needle does not guarantee that the sensor is fully accurate.')}</em></span></InfoTip><button className={compassMode==='diagram'?'active':''} onClick={()=>setCompassMode('diagram')}><Compass size={17}/><span><b>{t('Diagram Bearing','Bearing Diagram')}</b><small>{t('Acuan utara sejati','True-north reference')}</small></span></button></div></section>{sensorState==='unavailable'&&<div className="qibla-sensor-message" role="status"><AlertTriangle size={17}/>{t('Sensor orientasi tidak tersedia. Diagram Bearing tetap dapat digunakan.','Orientation sensor is unavailable. You can still use the Bearing Diagram.')}</div>}{sensorState==='denied'&&<div className="qibla-sensor-message" role="status"><AlertTriangle size={17}/>{t('Izin sensor ditolak. Aktifkan izin gerakan/orientasi browser atau gunakan Diagram Bearing.','Sensor permission was denied. Enable browser motion/orientation access or use the Bearing Diagram.')}</div>}<section className={`field-result-layout ${compassMode==='live'?'is-live':''}`}><div className={`card qibla-visual ${aligned?'is-aligned':''}`}><div className="qibla-hud"><span><LocateFixed size={14}/>{compassMode==='live'?t('KIBLAT · LANGSUNG','QIBLA · LIVE'):t('KIBLAT · DIAGRAM','QIBLA · DIAGRAM')}</span><b>{compassMode==='live'&&heading!==null?`${Math.round(heading)}°`:`${qiblaResult.angle.toFixed(1)}°`}</b></div><div className="qibla-compass" role="img" aria-label={t(`Kompas arah kiblat ${qiblaResult.angle.toFixed(2)} derajat dari utara sejati`,`Qibla compass ${qiblaResult.angle.toFixed(2)} degrees from true north`)}><div className="compass-glow"/><div className="compass-ring"><i className="compass-minor-ticks"/><span className="north"><b>U</b><small>0°</small></span><span className="east"><b>T</b><small>90°</small></span><span className="south"><b>S</b><small>180°</small></span><span className="west"><b>B</b><small>270°</small></span><div className="qibla-bearing" style={{ transform: `rotate(${compassMode==='live'&&liveDelta!==null?liveDelta:qiblaResult.angle}deg)` }}><i className="qibla-beam"/><span className="qibla-marker"><Navigation size={17}/></span></div><div className="compass-center"><span/><b>Ka'bah</b></div></div></div><div className="qibla-true-north"><span/><small>{t('UTARA SEJATI','TRUE NORTH')}</small></div></div><div className="card field-result-copy"><div className="qibla-mode-heading"><span className="section-kicker">{t('ARAH DARI UTARA SEJATI', 'BEARING FROM TRUE NORTH')}</span>{compassMode==='diagram'&&<InfoTip title={t('Mengapa kompas tidak bergerak?','Why does the compass not move?')} label={t('Informasi mode kompas','Compass mode information')} closeLabel={t('Tutup informasi','Close information')}>{t('Ini adalah diagram arah kiblat berdasarkan koordinat, bukan kompas langsung dari sensor ponsel. Jarum menunjukkan bearing dari utara sejati dan tidak mengikuti putaran perangkat. Gunakan kompas perangkat untuk menemukan utara sejati, lalu cocokkan dengan sudut yang ditampilkan.','This is a coordinate-based Qibla direction diagram, not a live phone-sensor compass. The needle shows the bearing from true north and does not follow device rotation. Use your device compass to find true north, then match the displayed angle.')}</InfoTip>}</div>{compassMode==='diagram'?<div className="qibla-static-notice"><Info size={16}/><span><b>{t('Mode diagram — tidak mengikuti putaran ponsel','Diagram mode — does not follow phone rotation')}</b><small>{t('Arah dihitung dari koordinat terhadap utara sejati.','Direction is calculated from coordinates relative to true north.')}</small></span></div>:<div className={`qibla-live-status ${aligned?'aligned':''}`} role="status"><Activity size={17}/><span><b>{heading===null?t('Menunggu data sensor…','Waiting for sensor data…'):aligned?t('Arah kiblat sejajar','Qibla direction aligned'):liveDelta>0?t(`Putar ke kanan ${Math.round(Math.abs(liveDelta))}°`,`Turn right ${Math.round(Math.abs(liveDelta))}°`):t(`Putar ke kiri ${Math.round(Math.abs(liveDelta))}°`,`Turn left ${Math.round(Math.abs(liveDelta))}°`)}</b><small>{t('Pegang ponsel mendatar dan jauhkan dari benda logam atau magnet.','Hold the phone flat and keep it away from metal or magnets.')}</small></span></div>}<strong>{qiblaResult.angle.toFixed(2)}°</strong><h2>{compassName(qiblaResult.angle, lang)}</h2><p>{compassMode==='live'?t('Putar badan bersama ponsel mengikuti petunjuk sampai indikator menyatakan arah kiblat sejajar.','Turn with your phone as directed until the indicator confirms the Qibla direction is aligned.'):t('Hadapkan arah utara sejati ke tanda U, lalu ikuti jarum emas menuju arah kiblat.', 'Align true north with U, then follow the gold needle toward the Qibla.')}</p><dl><div><dt>{t('Jarak ke Ka’bah', 'Distance to Kaaba')}</dt><dd>{Math.round(qiblaResult.km).toLocaleString(lang === 'en' ? 'en-GB' : 'id-ID')} km</dd></div><div><dt>{t('Lokasi', 'Location')}</dt><dd>{Number(location.lat).toFixed(4)}, {Number(location.lon).toFixed(4)}</dd></div></dl><div className="field-warning"><Info size={16}/>{t('Arah dan jarak dihitung pada model Bumi bola. Kompas ponsel dapat terpengaruh logam dan medan magnet; kalibrasi dan bandingkan dengan utara sejati.', 'Bearing and distance use a spherical Earth model. A phone compass can be affected by metal and magnetic fields; calibrate and compare with true north.')}</div></div></section></>}

    {valid && tool === 'langit' && <section className="science-metrics field-sky-results"><article><span><Sun size={17}/>{t('Tinggi Matahari', 'Sun altitude')}</span><b>{sky.sun.alt.toFixed(2)}°</b><small>{t('di atas/bawah ufuk', 'above/below horizon')}</small></article><article><span><Compass size={17}/>{t('Azimut Matahari', 'Sun azimuth')}</span><b>{sky.sun.az.toFixed(2)}°</b><small>{compassName(sky.sun.az, lang)}</small></article><article><span><Moon size={17}/>{t('Tinggi Bulan', 'Moon altitude')}</span><b>{sky.moon.alt.toFixed(2)}°</b><small>{t('di atas/bawah ufuk', 'above/below horizon')}</small></article><article><span><Compass size={17}/>{t('Azimut Bulan', 'Moon azimuth')}</span><b>{sky.moon.az.toFixed(2)}°</b><small>{compassName(sky.moon.az, lang)}</small></article><article><span><Moon size={17}/>{t('Iluminasi Bulan', 'Moon illumination')}</span><b>{sky.phase.illumination.toFixed(1)}%</b><small>{t('bagian tampak terang', 'visible illuminated portion')}</small></article><article><span><Crosshair size={17}/>{t('Elongasi', 'Elongation')}</span><b>{sky.phase.elongation.toFixed(2)}°</b><small>{t('jarak sudut Bulan–Matahari', 'Moon–Sun angular distance')}</small></article></section>}

    {valid && tool === 'salat' && <section className="card prayer-tool"><div className="card-header"><div><span className="section-kicker">{t('PERKIRAAN HARIAN', 'DAILY ESTIMATE')}</span><h2>{t('Waktu salat', 'Prayer times')}</h2></div><Clock3 size={20}/></div><div className="prayer-grid">{prayerRows.map(([id, en, value]) => <div key={id}><span>{t(id, en)}</span><b>{value ? clock(value, location) : '—'}</b><small>{zlabel(location)}</small></div>)}</div><div className="prayer-method-note"><b>{t('Parameter perhitungan','Calculation parameters')}</b><span>{t('Subuh −20° dan Isya −18° memakai tinggi pusat Matahari tanpa refraksi. Asar memakai bayangan satu kali ditambah bayangan saat transit; tinggi pusat tanpa refraksi dan deklinasi transit dipakai sebagai pendekatan. Terbit/terbenam memakai refraksi standar mesin, tanpa dip elevasi di atas ufuk setempat; tanpa ihtiyat tambahan.','Fajr −20° and Isha −18° use unrefracted solar-centre altitude. Asr uses one shadow length plus the transit shadow, approximated with unrefracted centre altitude and transit declination. Rise/set use standard engine refraction without elevation dip relative to local ground; no additional safety margin.')}</span></div><div className="field-warning"><Info size={16}/>{t('Waktu merupakan hasil perhitungan astronomis. Gunakan jadwal resmi masjid atau Kementerian Agama sebagai rujukan ibadah setempat.', 'Times are astronomical calculations. Use your mosque or official local schedule as the reference for worship.')}</div></section>}

    {valid && tool === 'koordinat' && <section className="field-coordinate-grid"><article className="card"><span>{t('Lintang desimal', 'Decimal latitude')}</span><b>{Number(location.lat).toFixed(6)}°</b><small>{dms(location.lat, 'lat')}</small></article><article className="card"><span>{t('Bujur desimal', 'Decimal longitude')}</span><b>{Number(location.lon).toFixed(6)}°</b><small>{dms(location.lon, 'lon')}</small></article><article className="card"><span>{t('Zona waktu', 'Time zone')}</span><b>UTC+{location.offset}</b><small>{zlabel(location)}</small></article><article className="card"><span>{t('Elevasi', 'Elevation')}</span><b>{Number(location.elev).toLocaleString(lang === 'en' ? 'en-GB' : 'id-ID')} m</b><small>{t('di atas permukaan laut', 'above sea level')}</small></article></section>}
  </div>;
}
