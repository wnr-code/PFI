/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { usePFI, go } from '../state.jsx';
import {
  calculateHisab, periods, periodNearObservationDate, SITES, formatLocal, isoDay, zlabel, hisabDateContext,
} from '../lib/astro.js';
import { formatDms } from '../lib/angles.js';
import { deviceLocation } from '../lib/device-location.js';
import { onGrantedLocation } from '../lib/auto-location.js';
import { shareCalculation } from '../lib/calculation-share.js';
import { bookMoonsetUncertain } from '../lib/bookMoonset.js';
import { api } from '../lib/api.js';
import { exportReport } from '../lib/export.js';
import { InfoTip } from '../components/InfoTip.jsx';
import { NurulHilalManual } from '../components/NurulHilalManual.jsx';
import { HilalTableManual } from '../components/HilalTableManual.jsx';
import { HilalChain } from '../components/HilalChain.jsx';
import { LunarEclipseBookManual } from '../components/LunarEclipseBookManual.jsx';
import { SolarEclipseBookManual } from '../components/SolarEclipseBookManual.jsx';
import {
  Calendar, MapPin, Settings, Sun, Moon, Compass, FileDown, Share2,
  ArrowRight, CheckCircle2, Info, History, Calculator, LocateFixed, Pencil, ShieldCheck, BookOpen, Database, X,
} from 'lucide-react';

const BULAN_HIJRIAH = [
  'Muharram', 'Safar', 'Rabi\'ul Awwal', 'Rabi\'ul Akhir',
  'Jumadil Awwal', 'Jumadil Akhir', 'Rajab', 'Syaban',
  'Ramadan', 'Syawal', 'Dzulqaidah', 'Dzulhijah',
];

function MetricInfo({ label, title, children }) {
  return <span className="metric-label-info">{label}<InfoTip title={title} label={`${title} · informasi`}>{children}</InfoTip></span>;
}

function KitabTrace({ k, t, dms, duration }) {
  const rows = [
    [t('Jarak Bumi–Bulan', 'Earth–Moon distance'), 'r', `${Math.round(k.moon.dist).toLocaleString('id-ID')} km`, 'hlm. 27'],
    [t('Tinggi geosentris Bulan', 'Geocentric lunar altitude'), 'hc', dms(k.geocentricAltitude), 'hlm. 28'],
    [t('Tinggi Matahari', 'Solar altitude'), 'hm', dms(k.sun.alt), 'hlm. 28–29'],
    [t('Beda azimut', 'Azimuth difference'), 'z = azc − azm', dms(k.azimuthDifference), 'hlm. 28'],
    [t('Paralaks horizontal', 'Horizontal parallax'), 'HP = asin(6378,14 ÷ r)', dms(k.horizontalParallax), 'hlm. 27–28'],
    [t('Semidiameter Bulan', 'Lunar semidiameter'), 'sdc = 0,272476 × HP', dms(k.semiDiameter), 'hlm. 28'],
    [t('Refraksi', 'Refraction'), 'Ref = 0,0167 ÷ tan(hc + 7,31 ÷ (hc + 4,4))', dms(k.refraction), 'hlm. 28'],
    [t('Kerendahan ufuk', 'Horizon dip'), 'Dip = (1,76 ÷ 60) × √TT', dms(k.dip), 'hlm. 25'],
    [t('Paralaks Bulan', 'Lunar parallax'), 'P = HP × cos hc', dms(k.parallax), 'hlm. 28'],
    [t('Nilai setelah paralaks', 'Value after parallax'), 'hc − P', dms(k.parallaxCorrectedAltitude), 'hlm. 28'],
    [t('Tinggi toposentris', 'Topocentric altitude'), k.secondaryCorrectionsApplied ? "hc′ = hc − P + Ref + Dip − sdc" : "hc′ = hc − P", dms(k.topocentricAltitude), 'hlm. 28'],
    [t('Elongasi geosentris', 'Geocentric elongation'), 'Elo = acos(sin hc sin hm + cos hc cos hm cos z)', dms(k.elongation), 'hlm. 29'],
    [t('Elo′ menurut kitab (hibrida)', 'Book-formula Elo′ (hybrid)'), "Elo′ = acos(sin hc′ sin hm + cos hc′ cos hm cos z)", dms(k.topocentricElongation), 'hlm. 29'],
    [t('Muktsul hilal', 'Crescent duration'), "mh = hc × 4′", duration(k.muktsulMinutes), 'hlm. 29'],
    [t('Beda tinggi', 'Altitude difference'), 'Y = hc − hm', dms(k.altitudeDifference), 'hlm. 29'],
    [t('Jarak sudut', 'Angular distance'), 'C = acos(cos z × cos Y)', dms(k.angularDistance), 'hlm. 29'],
  ];
  return <section className="kitab-trace"><header><div><small>{t('JEJAK RUMUS', 'FORMULA TRACE')}</small><h4>{t('Urutan perhitungan dan rujukan', 'Calculation sequence and references')}</h4></div><span>{t('Data awal → koreksi → hasil', 'Initial data → corrections → result')}</span></header><div className="kitab-trace-table"><div className="kitab-trace-row heading"><b>{t('Langkah', 'Step')}</b><b>{t('Rumus', 'Formula')}</b><b>{t('Hasil', 'Result')}</b><b>{t('Rujukan', 'Reference')}</b></div>{rows.map(([label, formula, value, source])=><div className="kitab-trace-row" key={label}><strong>{label}</strong><code data-label={t('Rumus', 'Formula')}>{formula}</code><span data-label={t('Hasil', 'Result')}>{value}</span><small data-label={t('Rujukan', 'Reference')}>{source}</small></div>)}</div></section>;
}

const BULAN_HIJRIAH_EN = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani",
  'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Sha\'ban',
  'Ramadan', 'Shawwal', 'Dhu al-Qidah', 'Dhu al-Hijjah',
];

export default function Hisab() {
  const { data, t, lang, loc, tell, update, open } = usePFI();
  const [bulan, setBulan] = useState(8); // Ramadan
  const [siteId, setSiteId] = useState(data.site || 'tasik');
  const [customSite, setCustomSite] = useState({ city: '', region: '', lat: '', lon: '', elev: '0', offset: '7' });
  const [locationSource, setLocationSource] = useState('manual');
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [openInfo, setOpenInfo] = useState(null);
  const metode = 'comparison';
  const [observationMode, setObservationMode] = useState('after-conjunction');
  const [observationDate, setObservationDate] = useState('');
  const [resultModel, setResultModel] = useState('comparison');
  const [exportLayout, setExportLayout] = useState('two-column');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [advancedStep, setAdvancedStep] = useState('guide');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  useEffect(() => {
    if (!advancedOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEscape = event => { if (event.key === 'Escape') setAdvancedOpen(false); };
    window.addEventListener('keydown', onEscape);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onEscape); };
  }, [advancedOpen]);
  const advancedTabs = [
    ['guide', t('Mulai di sini','Start here')],
    ['chain', t('Rangkaian tabel hilal','Crescent table chain')],
    ['solar-lunar', t('Data Matahari & Bulan','Sun & Moon data')],
    ['illumination', t('Nurul Hilal manual','Manual illumination')],
    ['solar-eclipse', t('Gerhana Matahari','Solar eclipse')],
    ['lunar-eclipse', t('Gerhana Bulan','Lunar eclipse')],
  ];
  const navigateAdvancedTab = (event, id) => {
    const current = advancedTabs.findIndex(([tab]) => tab === id);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? advancedTabs.length - 1
      : event.key === 'ArrowRight' ? (current + 1) % advancedTabs.length
      : event.key === 'ArrowLeft' ? (current + advancedTabs.length - 1) % advancedTabs.length : -1;
    if (next < 0) return;
    event.preventDefault();
    setAdvancedStep(advancedTabs[next][0]);
    document.getElementById(`hisab-workflow-tab-${advancedTabs[next][0]}`)?.focus();
  };

  const site = siteId === 'custom' ? { id: 'custom', site: customSite.city || t('Lokasi khusus', 'Custom location'), city: customSite.city || t('Lokasi khusus', 'Custom location'), region: customSite.region || '—', lat: Number(customSite.lat), lon: Number(customSite.lon), elev: Number(customSite.elev), offset: Number(customSite.offset), source: locationSource, accuracy: gpsAccuracy } : (SITES.find((s) => s.id === siteId) || SITES[0]);
  const editCustom = (field, value) => { setCustomSite((current) => ({ ...current, [field]: value })); if (locationSource === 'gps') { setLocationSource('manual'); setGpsAccuracy(null); } };
  const useGps = () => {
    setGpsBusy(true);
    deviceLocation().then(({ latitude, longitude, altitude, accuracy }) => {
      const browserOffset = -new Date().getTimezoneOffset() / 60;
      setCustomSite((current) => ({ ...current, city: current.city || t('Lokasi GPS saya', 'My GPS location'), lat: latitude.toFixed(7), lon: longitude.toFixed(7), elev: Number.isFinite(altitude) ? String(Math.round(altitude)) : '', offset: Number.isInteger(browserOffset) && browserOffset >= -12 && browserOffset <= 14 ? String(browserOffset) : current.offset }));
      setSiteId('custom'); setLocationSource('gps'); setGpsAccuracy(Number.isFinite(accuracy) ? Math.round(accuracy) : null);
      tell(Number.isFinite(altitude) ? t('Koordinat GPS diterapkan. Periksa elevasi dan zona waktu.', 'GPS coordinates applied. Check elevation and time zone.') : t('Koordinat GPS diterapkan. Elevasi belum diketahui; isi elevasi sebelum menghitung.', 'GPS coordinates applied. Elevation is unknown; enter elevation before calculating.'));
    }).catch(error => tell(error.message)).finally(() => setGpsBusy(false));
  };

  useEffect(() => onGrantedLocation(useGps), []);

  const hitung = async () => {
    setBusy(true);
    try {
      if (siteId === 'custom' && (!customSite.city.trim() || !customSite.lat.trim() || !customSite.lon.trim() || !customSite.elev.trim() || !Number.isFinite(site.lat) || site.lat < -90 || site.lat > 90 || !Number.isFinite(site.lon) || site.lon < -180 || site.lon > 180 || !Number.isFinite(site.elev) || site.elev < -500 || site.elev > 9000 || !Number.isInteger(site.offset) || site.offset < -12 || site.offset > 14)) throw new Error(t('Lengkapi lokasi khusus dengan koordinat, elevasi, dan zona waktu yang valid.', 'Complete the custom location with valid coordinates, elevation, and time zone.'));
      if (site.elev < 0) throw new Error(t('Hisab perbandingan belum mendukung elevasi negatif: koreksi dip kitab tidak terdefinisi untuk nilai tersebut.', 'Comparison hisab does not yet support negative elevation: the book dip correction is undefined for that value.'));
      const now = new Date();
      const candidates = observationMode === 'manual-date' ? [] : periods(now, site);
      const period = observationMode === 'manual-date'
        ? periodNearObservationDate(observationDate, bulan + 1, site)
        : candidates.find((item) => item.month === bulan + 1 && item.start >= isoDay(now, site))
          || candidates.find((item) => item.month === bulan + 1);
      if (!period) throw new Error(t('Periode Hijriah tidak ditemukan.', 'Hijri period was not found.'));
      const r = calculateHisab(period, site, metode, observationMode, observationDate);
      setResult(r);
      try {
        const saved = await api('/api/hisab', 'POST', {
          site: siteId,
          location: siteId === 'custom' ? site : undefined,
          start: period.start,
          method: metode,
          observationMode,
          observationDate: observationMode === 'manual-date' ? observationDate : undefined,
          result: r,
        });
        tell(saved?.saved ? t('Perhitungan selesai dan tersimpan.', 'Calculation completed and saved.') : t('Perhitungan selesai, tetapi tidak tersimpan. Masuk untuk menyimpan.', 'Calculation completed, but was not saved. Sign in to save it.'));
      } catch (e) {
        tell(t('Perhitungan selesai, tetapi gagal disimpan. Unduh hasil sebelum meninggalkan halaman.', 'Calculation completed but could not be saved. Download the result before leaving this page.'));
      }
    } catch (e) {
      tell(e.message || 'Perhitungan gagal.');
    } finally {
      setBusy(false);
    }
  };

  const formatAngle = (v) => v?.toFixed?.(3) ?? '—';
  const dms = formatDms;
  const formatTime = (v) => {
    if (!v) return '—';
    return formatLocal(v, result?.loc || site, lang, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  };
  const duration = (minutes) => {
    if (!Number.isFinite(minutes)) return '—';
    const total = Math.max(0, Math.round(minutes * 60));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };
  const hourDuration = (hours) => {
    if (!Number.isFinite(hours)) return '—';
    const totalSeconds = Math.round(Math.abs(hours) * 3600);
    const wholeHours = Math.floor(totalSeconds / 3600);
    const remainder = totalSeconds % 3600;
    return `${hours < 0 && totalSeconds ? '−' : ''}${String(wholeHours).padStart(2, '0')}:${String(Math.floor(remainder / 60)).padStart(2, '0')}:${String(remainder % 60).padStart(2, '0')}`;
  };

  const bulanLabel = (lang === 'id' ? BULAN_HIJRIAH : BULAN_HIJRIAH_EN)[(result?.period?.month ?? bulan + 1) - 1];

  return (
    <div className="page-wrap hisab-page page-enter">
      <header className="science-page-head page-head">
        <div><div className="eyebrow"><i /> {t('LABORATORIUM HISAB', 'CALCULATION LABORATORY')}</div>
        <h1>{t('Hisab awal bulan', 'New month calculation')}</h1>
        <p>{t('Hitung ijtimak, matahari terbenam, tinggi hilal, dan elongasi menggunakan kriteria MABIMS.', 'Calculate conjunction, sunset, crescent height, and elongation using MABIMS criteria.')}</p></div>
        <div className="hisab-head-actions"><span className="method-badge"><Calculator size={16}/>MABIMS 2021</span><button className="btn secondary" onClick={() => go('kalkulator')}><Compass size={16}/>{t('Kalkulator Lapangan', 'Field Calculator')}</button></div>
      </header>

      <section className="card hisab-parameters">
        <div className="card-header"><div><span className="section-kicker">{t('PARAMETER HISAB', 'CALCULATION PARAMETERS')}</span><h2>{t('Tentukan periode dan lokasi', 'Select period and location')}</h2></div><Settings size={20}/></div>
        <div className="card-body">
          <p className="hisab-quick-guide">{t('1. Pilih bulan awal dan lokasi → 2. Periksa tanggal serta elevasi jika memakai GPS → 3. Hitung, lalu baca perbedaan waktu/model pada hasil. Tidak perlu mengisi lembar ahli untuk hasil utama.', '1. Choose target month and location → 2. Check date and elevation when using GPS → 3. Calculate, then read time/model differences in the result. Expert worksheets are not needed for the main result.')}</p>
          <div className="hisab-form-grid">
            <div className="field">
              <label htmlFor="hisab-month">{t('Bulan Hijriah', 'Hijri Month')}<InfoTip title={t('Bulan target','Target month')} label={t('Informasi bulan Hijriah','Hijri month information')}>{t('Aplikasi mencari akhir bulan sebelumnya dan menghitung kondisi hilal untuk awal bulan yang dipilih.','The app finds the preceding month end and calculates crescent conditions for the selected month.')}</InfoTip></label>
              <select id="hisab-month" value={bulan} onChange={(e) => setBulan(Number(e.target.value))}>
                {BULAN_HIJRIAH.map((b, i) => (
                  <option key={i} value={i}>{b}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="hisab-site">{t('Lokasi Pengamatan', 'Observation Site')}<InfoTip title={t('Lokasi pengamatan','Observation site')} label={t('Informasi lokasi pengamatan','Observation site information')}>{t('Koordinat, elevasi, dan zona waktu memengaruhi sunset, tinggi hilal, paralaks, dip, serta waktu lokal.','Coordinates, elevation, and time zone affect sunset, lunar altitude, parallax, dip, and local time.')}</InfoTip></label>
              <select id="hisab-site" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
                {SITES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.city}, {s.region}
                  </option>
                ))}
                <option value="custom">{t('Lokasi khusus…', 'Custom location…')}</option>
              </select>
              {siteId !== 'custom' && <small>{site.sourceUrl ? <>{t('Sumber lokasi:', 'Location source:')} <a href={site.sourceUrl} target="_blank" rel="noreferrer">{site.sourceName}</a> · {t('Data dilaporkan, bukan jadwal kegiatan; verifikasi titik dan elevasi sebelum pengamatan.', 'Reported data, not an event schedule; verify site and elevation before observing.')}</> : t('Lokasi katalog lama: sumber koordinat dan elevasi belum terverifikasi. Periksa sebelum digunakan.', 'Legacy catalogue location: coordinates and elevation have not been source-verified. Check before use.')}</small>}
              {siteId !== 'custom' && site.sourceNote && <small>{t(site.sourceNote,site.sourceNoteEn || site.sourceNote)} {site.alternateSourceUrl && <a href={site.alternateSourceUrl} target="_blank" rel="noreferrer">{t('Lihat laporan pembanding','See conflicting report')}</a>}</small>}
            </div>
            <div className="field hisab-method-readonly"><b>{t('Metode otomatis', 'Automatic method')}</b><p>{t('Perbandingan astronomi modern dan koreksi kitab hibrida dengan ambang MABIMS 2021. Jalur tabel kitab yang memakai waktu pengamatan berbeda ditampilkan terpisah pada hasil.', 'Modern astronomy versus hybrid book corrections using MABIMS 2021 thresholds. The book-table track, which may use a different observation time, appears separately in the results.')}</p></div>
          </div>
          <div className="field"><label htmlFor="hisab-observation-mode">{t('Waktu pengamatan','Observation time')}</label><select id="hisab-observation-mode" value={observationMode} onChange={e=>setObservationMode(e.target.value)}><option value="after-conjunction">{t('Sunset pertama setelah ijtimak modern','First sunset after modern conjunction')}</option><option value="reference-eve">{t('Sunset sehari sebelum tanggal acuan','Sunset on the day before the reference date')}</option><option value="manual-date">{t('Pilih tanggal sunset sendiri','Choose sunset date')}</option></select><small>{t('Tanggal acuan berasal dari Umm al-Qura, bukan keputusan resmi setempat. Jika sunset sebelum ijtimak, ambang hilal baru tidak dievaluasi.','The reference date comes from Umm al-Qura, not a local official decision. If sunset precedes conjunction, new-crescent thresholds are not evaluated.')}</small></div>{observationMode==='manual-date' && <div className="field"><label htmlFor="hisab-observation-date">{t('Tanggal sunset lokal','Local sunset date')}</label><input id="hisab-observation-date" type="date" value={observationDate} onChange={e=>setObservationDate(e.target.value)}/><small>{t('Aplikasi mencari tanggal 1 Umm al-Qura bulan yang dipilih dalam jarak 5 hari dari tanggal ini, termasuk tahun sebelumnya. Batas 5 hari adalah pengaman aplikasi, bukan aturan kitab atau keputusan resmi.','The app finds day 1 of the selected Umm al-Qura month within 5 days of this date, including previous years. The 5-day limit is an application safeguard, not a book rule or official decision.')}</small></div>}
          <details className="location-source-note"><summary>{t('Titik lain di Jawa Barat yang masih ditelusuri','Other West Java sites under review')}</summary><p>{t('Baro Gebang (Cirebon) dan Imah Noong (Bandung Barat) telah tersedia sebagai pilihan. Cipatujah (Tasikmalaya), Pondok Bali (Subang), Santolo (Garut), Keusik Luhur (Pangandaran), dan Gunung Putri (Banjar) masih ditelusuri koordinat serta elevasi titik pengamatannya. Gunakan lokasi khusus jika memiliki data terverifikasi.','Baro Gebang (Cirebon) and Imah Noong (West Bandung) are available as choices. Coordinates and elevation are still being checked for Cipatujah (Tasikmalaya), Pondok Bali (Subang), Santolo (Garut), Keusik Luhur (Pangandaran), and Gunung Putri (Banjar). Use a custom location if you have verified data.')} <a href="https://kemenag.go.id/nasional/pemantauan-hilal-awal-ramadan-1446-h-digelar-di-125-titik-SNcqC?audio=1" target="_blank" rel="noreferrer">{t('Daftar Kemenag 2025','Kemenag 2025 list')}</a></p></details>
          {siteId === 'custom' && <div className="custom-site-panel">
            <div className="custom-site-head"><MapPin size={17}/><div><b>{t('Koordinat lokasi khusus', 'Custom location coordinates')}</b><small>{t('Pilih GPS atau isi manual. Kedua cara memakai rumus yang sama.', 'Choose GPS or manual entry. Both use the same formulas.')}</small></div><button type="button" className="info-popover-trigger" aria-label={t('Informasi lokasi', 'Location information')} onClick={()=>setOpenInfo(openInfo==='location'?null:'location')}><Info size={15}/></button>{openInfo==='location'&&<div className="info-popover"><button onClick={()=>setOpenInfo(null)}>×</button><b>{t('Sumber koordinat', 'Coordinate source')}</b><p>{t('GPS mengisi koordinat perangkat. Jika salah satu nilainya diedit, sumber otomatis berubah menjadi Manual agar asal data tetap jujur.', 'GPS fills device coordinates. Editing any value automatically changes the source to Manual so data provenance remains honest.')}</p></div>}</div>
            <div className="location-methods"><button type="button" className={locationSource==='gps'?'active':''} onClick={useGps} disabled={gpsBusy}><LocateFixed size={16}/><span><b>{gpsBusy?t('Mencari GPS…','Locating…'):t('Gunakan GPS','Use GPS')}</b><small>{t('Koordinat perangkat','Device coordinates')}</small></span></button><button type="button" className={locationSource==='manual'?'active':''} onClick={()=>{setLocationSource('manual');setGpsAccuracy(null)}}><Pencil size={16}/><span><b>{t('Isi manual','Manual entry')}</b><small>{t('Koordinat dapat diketik','Editable coordinates')}</small></span></button></div>
            <div className={`location-source-note ${locationSource}`}><b>{locationSource==='gps'?t('Sumber: GPS perangkat','Source: device GPS'):t('Sumber: input manual','Source: manual input')}</b><span>{locationSource==='gps'&&gpsAccuracy?t(` · akurasi ±${gpsAccuracy} meter`,` · accuracy ±${gpsAccuracy} metres`):''}</span><small>{locationSource==='gps'?t('Mengedit nilai di bawah akan mengubah sumber menjadi Manual.','Editing a value below will change the source to Manual.'):t('Nilai diperiksa sebelum perhitungan.','Values are validated before calculation.')}</small></div>
            <div className="custom-site-grid"><div className="field"><label htmlFor="hisab-custom-name">{t('Nama lokasi', 'Location name')}</label><input id="hisab-custom-name" value={customSite.city} maxLength={80} onChange={e=>editCustom('city',e.target.value)} placeholder="Observatorium…"/></div><div className="field"><label htmlFor="hisab-custom-region">{t('Wilayah', 'Region')}</label><input id="hisab-custom-region" value={customSite.region} maxLength={80} onChange={e=>editCustom('region',e.target.value)} placeholder="Kabupaten / negara"/></div><div className="field"><label htmlFor="hisab-custom-lat">Latitude (−90…90)</label><input id="hisab-custom-lat" type="number" step="any" min="-90" max="90" value={customSite.lat} onChange={e=>editCustom('lat',e.target.value)}/></div><div className="field"><label htmlFor="hisab-custom-lon">Longitude (−180…180)</label><input id="hisab-custom-lon" type="number" step="any" min="-180" max="180" value={customSite.lon} onChange={e=>editCustom('lon',e.target.value)}/></div><div className="field"><label htmlFor="hisab-custom-elev">{t('Elevasi meter', 'Elevation metres')}</label><input id="hisab-custom-elev" type="number" min="-500" max="9000" value={customSite.elev} onChange={e=>editCustom('elev',e.target.value)}/></div><div className="field"><label htmlFor="hisab-custom-offset">{t('Zona waktu UTC', 'UTC time zone')}</label><select id="hisab-custom-offset" value={customSite.offset} onChange={e=>editCustom('offset',e.target.value)}>{Array.from({length:27},(_,i)=>i-12).map(value=><option key={value} value={value}>UTC{value>=0?'+':''}{value}</option>)}</select></div></div>
          </div>}
          <div style={{ marginTop: 20 }}>
            <button
              className="btn primary full"
              onClick={hitung}
              disabled={busy}
            >
              {busy ? t('Menghitung…', 'Calculating…') : <><Calculator size={18} /> {t('Hitung Sekarang', 'Calculate Now')}</>}
            </button>
          </div>
        </div>
      </section>

      {result && (() => {
        const modern = result.models.modern; const kitab = result.models.adDurrul; const resultSite = result.loc; const dates = hisabDateContext(result.period, resultSite, result.sunset);
        const rows = [
          [t('Tinggi hilal', 'Crescent altitude'), dms(modern.moon.alt), dms(kitab.topocentricAltitude)],
          [t('Elongasi geosentris', 'Geocentric elongation'), dms(modern.elongation), dms(kitab.elongation)],
          [t('Azimut hilal', 'Crescent azimuth'), dms(modern.moon.az), dms(kitab.moon.az)],
          [t('Azimut Matahari', 'Solar azimuth'), dms(modern.sun.az), dms(kitab.sun.az)],
          [t('Iluminasi', 'Illumination'), `${modern.illumination.toFixed(3)}%`, `${kitab.illumination.toFixed(3)}%`],
          [t('Kriteria MABIMS', 'MABIMS criteria'), modern.meets===null ? t('Belum ijtimak','Before conjunction') : modern.meets ? t('Memenuhi', 'Meets') : t('Belum', 'Not met'), kitab.meets===null ? t('Belum ijtimak','Before conjunction') : kitab.meets ? t('Memenuhi', 'Meets') : t('Belum', 'Not met')],
        ];
        return <section className="hisab-dual-results">
          <div className="hisab-result-intro"><div><span className="section-kicker">{t('HASIL TERORGANISIR', 'ORGANIZED RESULTS')}</span><h2>{t('Perbandingan dua model', 'Two-model comparison')}</h2><p>{t('Waktu ditampilkan hingga detik. Pilih model untuk melihat rincian koreksinya.', 'Times are displayed to the second. Select a model to inspect its corrections.')}</p></div><span className="method-badge"><Calculator size={16}/>{result.criteria.name}</span></div>
          <p className="hisab-result-context">{t('Acuan bulan','Reference month')} {bulanLabel} {result.period.year} H · {resultSite.city} · {zlabel(resultSite)}. {t('Perubahan parameter memerlukan perhitungan ulang.','Recalculate after changing parameters.')}</p>{dates && <p className="hisab-result-context">{t('Tanggal 1 acuan Umm al-Qura','Umm al-Qura reference day 1')}: <b>{dates.referenceDate}</b>. {result.observationMode==='manual-date' ? t('Perhitungan memakai tanggal sunset lokal yang dipilih pengguna, bukan otomatis tanggal keputusan resmi.','Calculation uses the user-selected local sunset date, not necessarily an official decision date.') : result.observationMode==='reference-eve' ? t('Perhitungan memakai sunset pada hari sebelum tanggal acuan, bukan otomatis tanggal keputusan resmi.','Calculation uses sunset on the day before the reference date, not necessarily an official decision date.') : t('Perhitungan memakai sunset pertama setelah ijtimak modern, bukan otomatis malam sebelumnya atau tanggal keputusan resmi.','Calculation uses the first sunset after modern conjunction, not necessarily the previous evening or an official decision date.')}{dates.offsetFromReferenceEveDays !== 0 && <strong> {t('Tanggal sunset berbeda dari hari sebelum acuan; jangan anggap ini hasil rukyat pada malam sebelumnya.','The sunset date differs from the day before the reference; do not treat this as the previous evening’s observation.')}</strong>}</p>}<div className="hisab-time-strip"><article><span>{t('Ijtimak modern', 'Modern conjunction')}</span><b>{formatTime(result.conj)}</b><small>{formatLocal(result.conj,resultSite,lang,{dateStyle:'medium'})} · {zlabel(resultSite)}</small></article><article><span>{t('Matahari terbenam', 'Sunset')}</span><b>{formatTime(result.sunset)}</b><small>{formatLocal(result.sunset,resultSite,lang,{dateStyle:'medium'})} · {zlabel(resultSite)}</small></article><article><span>{t('Sunset − ijtimak', 'Sunset − conjunction')}</span><b>{hourDuration(result.age)}</b><small>{t('jam:menit:detik', 'hours:minutes:seconds')}</small></article></div>
          {result.age<=0 && <p className="field-warning" role="status">{t('Sunset terjadi sebelum atau tepat saat ijtimak modern. Bulan belum menjadi hilal baru; ambang hilal baru dan perkiraan muktsul tidak dievaluasi.','Sunset is before or at modern conjunction. The Moon is not yet a new crescent; new-crescent thresholds and crescent duration are not evaluated.')}</p>}
          <div className="model-tabs" role="tablist" aria-label={t('Pilih rincian model hisab','Choose calculation model details')}><button type="button" role="tab" aria-selected={resultModel==='comparison'} className={resultModel==='comparison'?'active':''} onClick={()=>setResultModel('comparison')}>{t('Bandingkan', 'Compare')}</button><button type="button" role="tab" aria-selected={resultModel==='modern'} className={resultModel==='modern'?'active':''} onClick={()=>setResultModel('modern')}>{t('Astronomi modern', 'Modern astronomy')}</button><button type="button" role="tab" aria-selected={resultModel==='kitab'} className={resultModel==='kitab'?'active':''} onClick={()=>setResultModel('kitab')}>Ad-Durrul Aniq</button></div>
          {resultModel==='comparison' && <div className="model-comparison"><header><b>{t('Parameter', 'Parameter')}</b><b>{t('Astronomi modern', 'Modern astronomy')}</b><b>Ad-Durrul Aniq</b></header>{rows.map(([label,a,b])=><div key={label}><span>{label}</span><strong data-label={t('Astronomi modern', 'Modern astronomy')}>{a}</strong><strong data-label="Ad-Durrul Aniq">{b}</strong></div>)}</div>}{resultModel==='comparison'&&<div className="model-agreement diagnostic"><Info size={16}/><div><b>{t('Ringkasan selisih model','Model-difference summary')}</b><p>{t('Selisih tinggi','Altitude delta')}: {dms(result.comparison.altitudeDifference)} · {t('selisih elongasi','elongation delta')}: {dms(result.comparison.elongationDifference)}. {t('Ini adalah informasi diagnostik, bukan penilaian benar atau salah, karena definisi koreksi tinggi kedua model berbeda.','This is diagnostic information, not a correctness verdict, because the models use different altitude-correction definitions.')}</p></div></div>}
          {resultModel==='modern' && <div className="model-detail"><div className="model-detail-head modern"><div><small>MODEL 01</small><h3>{t('Astronomi modern', 'Modern astronomy')}</h3><p>Astronomy Engine 2.1.19 · {t('posisi toposentris dengan refraksi standar', 'topocentric position with standard refraction')}</p></div><span className={modern.meets?'pass':'fail'}>{modern.meets===null?t('Belum ijtimak','Before conjunction'):modern.meets?t('Memenuhi ambang lokal','Meets local thresholds'):t('Belum memenuhi','Not met')}</span></div><div className="detail-metrics"><article><span>{t('Tinggi toposentris', 'Topocentric altitude')}</span><b>{dms(modern.moon.alt)}</b><small>{formatAngle(modern.moon.alt)}°</small></article><article><MetricInfo label={t('Elongasi geosentris','Geocentric elongation')} title={t('Elongasi','Elongation')}>{t('Jarak sudut antara pusat Bulan dan Matahari jika dilihat dari pusat Bumi.','Angular separation between the centres of the Moon and Sun as viewed from Earth’s centre.')}</MetricInfo><b>{dms(modern.elongation)}</b><small>{formatAngle(modern.elongation)}°</small></article><article><span>{t('Azimut Bulan', 'Lunar azimuth')}</span><b>{dms(modern.moon.az)}</b></article><article><span>{t('Azimut Matahari', 'Solar azimuth')}</span><b>{dms(modern.sun.az)}</b></article><article><span>{t('Iluminasi', 'Illumination')}</span><b>{modern.illumination.toFixed(3)}%</b></article><article><span>{t('Jarak Bulan', 'Lunar distance')}</span><b>{Math.round(modern.moon.dist).toLocaleString('id-ID')} km</b></article><article><span>{t('Asensiorekta Bulan', 'Lunar right ascension')}</span><b>{modern.moon.ra.toFixed(6)}h</b></article><article><span>{t('Deklinasi Bulan', 'Lunar declination')}</span><b>{dms(modern.moon.dec)}</b></article><article><span>{t('Tinggi Matahari', 'Solar altitude')}</span><b>{dms(modern.sun.alt)}</b></article></div></div>}
          {resultModel==='kitab' && <div className="model-detail"><div className="model-detail-head kitab"><div><small>MODEL 02</small><h3>Ad-Durrul Aniq</h3><p>{t('Koreksi hilal hlm. 41–43; ephemeris dasar Astronomy Engine', 'Crescent corrections pp. 41–43; base ephemeris from Astronomy Engine')}</p></div><span className={kitab.meets?'pass':'fail'}>{kitab.meets===null?t('Belum ijtimak','Before conjunction'):kitab.meets?t('Memenuhi ambang lokal','Meets local thresholds'):t('Belum memenuhi','Not met')}</span></div>{kitab.ijtima ? <section className="kitab-trace" aria-label={t('Ijtimak tabel kitab','Book-table conjunction')}><header><div><small>{t('IJTIMAK TABEL KITAB','BOOK-TABLE CONJUNCTION')}</small><h4>{t('Ijtimak Ad-Durrul Aniq','Ad-Durrul Aniq conjunction')}</h4></div><span>{formatLocal(kitab.ijtima.utc,resultSite,lang,{dateStyle:'medium',timeStyle:'medium'})} {zlabel(resultSite)}</span></header><p>{t('Bulan yang berakhir','Ending month')}: {BULAN_HIJRIAH[kitab.ijtima.month-1]} {kitab.ijtima.year} H · {t('Alamah muaddalah','Corrected alamah')}: {kitab.ijtima.adjusted.toFixed(4)} · ΔT: {kitab.ijtima.deltaTSeconds.toFixed(1)} {t('detik','seconds')}</p><div className="kitab-trace-table"><div className="kitab-trace-row heading"><b>{t('Ta’dil','Correction')}</b><b>{t('Argumen','Argument')}</b><b>{t('Koreksi (hari)','Correction (days)')}</b><b>{t('Rujukan','Reference')}</b></div>{kitab.ijtima.corrections.map((value,index)=><div className="kitab-trace-row" key={index}><strong>T{index+1}</strong><code data-label={t('Argumen','Argument')}>{kitab.ijtima.arguments[index].toFixed(4)}°</code><span data-label={t('Koreksi (hari)','Correction (days)')}>{value.toFixed(4)}</span><small data-label={t('Rujukan','Reference')}>hlm. 227–231</small></div>)}</div><p>{t('Ijtimak dihitung dari tabel kitab. ET didekati TT dan dikonversi dengan ΔT Astronomy Engine; UT didekati sebagai UTC. Data hilal di bawah tetap menggunakan sunset dan ephemeris modern, bukan hasil penuh tabel kitab.', 'Conjunction is calculated from the book tables. ET is approximated as TT and converted using Astronomy Engine ΔT; UT is approximated as UTC. The crescent data below still uses modern sunset and ephemeris, not a complete book-table calculation.')}</p></section> : <p>{t('Ijtimak tabel kitab tidak tersedia untuk periode ini.','Book-table conjunction is unavailable for this period.')}</p>}<div className="detail-metrics"><article><MetricInfo label={t('Tinggi geosentris (hc)','Geocentric altitude (hc)')} title={t('Tinggi geosentris','Geocentric altitude')}>{t('Ketinggian pusat Bulan terhadap ufuk sebelum koreksi pengamat seperti paralaks dan refraksi.','Altitude of the Moon’s centre above the horizon before observer corrections such as parallax and refraction.')}</MetricInfo><b>{dms(kitab.geocentricAltitude)}</b></article><article><span>{t('Paralaks horizontal (HP)', 'Horizontal parallax (HP)')}</span><b>{dms(kitab.horizontalParallax)}</b></article><article><MetricInfo label={t('Paralaks Bulan (P)','Lunar parallax (P)')} title={t('Paralaks','Parallax')}>{t('Perubahan posisi tampak Bulan akibat pengamatan dilakukan dari permukaan Bumi, bukan dari pusat Bumi.','The apparent shift of the Moon because observation is made from Earth’s surface rather than its centre.')}</MetricInfo><b>{dms(kitab.parallax)}</b></article><article><span>{t('Nilai awal setelah paralaks (hc − P)','Initial value after parallax (hc − P)')}</span><b>{dms(kitab.parallaxCorrectedAltitude)}</b><small>{kitab.secondaryCorrectionsApplied?t('positif: koreksi lanjutan diterapkan','positive: further corrections applied'):t('negatif: koreksi lanjutan tidak diterapkan','negative: further corrections not applied')}</small></article><article><MetricInfo label={t('Refraksi (Ref)','Refraction (Ref)')} title={t('Refraksi','Refraction')}>{t('Pembelokan cahaya oleh atmosfer yang membuat benda dekat ufuk tampak lebih tinggi.','Atmospheric bending of light that makes an object near the horizon appear higher.')}</MetricInfo><b>{dms(kitab.refraction)}</b>{kitab.refraction===null&&<small>{t('Tidak dihitung: hc ≤ −4,3° (batas aplikasi); koreksi tidak diterapkan.','Not calculated: hc ≤ −4.3° (application cutoff); correction not applied.')}</small>}</article><article><MetricInfo label={t('Kerendahan ufuk (Dip)','Horizon dip')} title={t('Dip atau kerendahan ufuk','Horizon dip')}>{t('Penurunan ufuk tampak akibat ketinggian tempat pengamat di atas permukaan acuan.','The apparent lowering of the horizon caused by the observer’s elevation.')}</MetricInfo><b>{dms(kitab.dip)}</b></article><article><MetricInfo label={t('Semidiameter Bulan','Lunar semidiameter')} title={t('Semidiameter','Semidiameter')}>{t('Setengah diameter sudut piringan Bulan; digunakan untuk berpindah antara pusat dan tepi piringan.','Half the Moon’s apparent angular diameter, used to relate its centre and limb.')}</MetricInfo><b>{dms(kitab.semiDiameter)}</b></article><article className="highlight"><MetricInfo label={t('Tinggi toposentris (hc′)','Topocentric altitude (hc′)')} title={t('Tinggi toposentris','Topocentric altitude')}>{t('Tinggi hilal setelah koreksi yang berkaitan dengan posisi pengamat di permukaan Bumi.','Crescent altitude after corrections related to the observer’s position on Earth’s surface.')}</MetricInfo><b>{dms(kitab.topocentricAltitude)}</b></article><article><MetricInfo label={t('Elongasi geosentris','Geocentric elongation')} title={t('Elongasi','Elongation')}>{t('Jarak sudut antara pusat Bulan dan Matahari jika dilihat dari pusat Bumi.','Angular separation between the centres of the Moon and Sun as viewed from Earth’s centre.')}</MetricInfo><b>{dms(kitab.elongation)}</b></article><article><MetricInfo label={t('Elo′ menurut kitab (hibrida)','Book-formula Elo′ (hybrid)')} title={t('Elo′ menurut kitab (hibrida)','Book-formula Elo′ (hybrid)')}>{t('Rumus Elo′ kitab memakai tinggi terkoreksi hc′ bersama hm dan beda azimut geosentris; bukan pemisahan dua vektor toposentris modern.','Book-formula Elo′ combines corrected hc′ with geocentric hm and azimuth difference; it is not a modern two-vector topocentric separation.')}</MetricInfo><b>{dms(kitab.topocentricElongation)}</b></article><article><MetricInfo label={t('Beda azimut','Azimuth difference')} title={t('Beda azimut','Azimuth difference')}>{t('Kitab hlm. 28 menulis z = azimut Bulan − azimut Matahari dan tidak menjelaskan normalisasi. Di peralihan 0°/360°, tanda z dan selisih terpendek dapat berlawanan; arah fisik tidak disimpulkan dari tanda itu saja.','Book p. 28 writes z as lunar azimuth minus solar azimuth and does not explain normalization. Across 0°/360°, its sign and the shortest difference can disagree; physical direction is not inferred from that sign alone.')}</MetricInfo><b>{dms(kitab.azimuthDifference)}</b><small>{kitab.azimuthComparison?.shortest===null?t('Beda 180°: arah terpendek tidak tunggal.','180° difference: shortest direction is not unique.'):kitab.azimuthComparison?.crossesSeam?t('Melintasi 0°: tanda kitab tidak dipakai menyimpulkan arah fisik.','Across 0°: the book sign is not used to infer physical direction.'):kitab.position==='south'?t('selatan menurut tanda z kitab','south according to book z sign'):kitab.position==='north'?t('utara menurut tanda z kitab','north according to book z sign'):t('tanda z nol; arah tidak ditentukan kitab','z is zero; book direction unspecified')}{kitab.azimuthComparison?.crossesSeam&&<> · {t('selisih terpendek (diagnostik)','shortest difference (diagnostic)')}: {dms(kitab.azimuthComparison.shortest)}</>}</small></article><article><MetricInfo label={t('Muktsul hilal','Crescent duration')} title={t('Muktsul','Crescent duration')}>{t('Hasil rumus hc × 4 menit adalah pendekatan, bukan waktu terbenam hasil pengamatan.','The hc × 4 minutes formula is an approximation, not an observed moonset.')}</MetricInfo><b>{duration(kitab.muktsulMinutes)}</b><small>{kitab.muktsulApplicable?(bookMoonsetUncertain(kitab)?t('hasil aritmetika; hc′ tidak positif, jangan tafsirkan sebagai lama di atas ufuk','arithmetic result; hc′ is not positive, do not interpret as time above the horizon'):t('menit:detik · perkiraan','minutes:seconds · estimate')):kitab.muktsulReason==='before-conjunction'?t('tidak dihitung sebelum ijtimak','not calculated before conjunction'):t('tidak dihitung karena hc tidak positif','not calculated because hc is not positive')}</small></article><article><span>{t('Nurul Hilal (ephemeris hibrida)', 'Crescent illumination (hybrid ephemeris)')}</span><b>{kitab.illumination.toFixed(3)}%</b><small>{t('Tabel Nurul Qamar belum dipakai pada hasil ini','Book Nurul Qamar table is not used in this result')}</small></article><article><MetricInfo label={t('Beda tinggi Matahari–hilal','Sun–crescent altitude difference')} title={t('Beda tinggi','Altitude difference')}>{t('Selisih tinggi geosentris Bulan dan Matahari pada waktu pengamatan.','Difference between the geocentric altitudes of the Moon and Sun at observation time.')}</MetricInfo><b>{dms(kitab.altitudeDifference)}</b></article><article><MetricInfo label={t('Jarak sudut (C)','Angular distance (C)')} title={t('Jarak sudut','Angular distance')}>{t('Pemisahan sudut Bulan–Matahari yang dihitung dari beda azimut dan beda tinggi menurut rumus kitab.','Moon–Sun angular separation derived from azimuth and altitude differences using the book’s formula.')}</MetricInfo><b>{dms(kitab.angularDistance)}</b></article><article><span>{t('Perkiraan Bulan terbenam', 'Estimated moonset')}</span><b>{bookMoonsetUncertain(kitab)?'—':formatTime(kitab.estimatedMoonset)}</b><small>{bookMoonsetUncertain(kitab)?t('Tidak disimpulkan karena hc′ tidak positif; batas pengaman aplikasi.','Not inferred because hc′ is not positive; application safeguard.'):zlabel(resultSite)}</small></article></div><KitabTrace k={kitab} t={t} dms={dms} duration={duration}/><div className="formula-note"><Info size={17}/><p>{t('Model kitab menerapkan hc′ = hc − paralaks; refraksi, dip, dan semidiameter hanya diterapkan bila hasil awal positif. Untuk transparansi ilmiah, ephemeris dasarnya masih berasal dari Astronomy Engine; tabel gerak hilal dan anomali untuk Nurul Hilal asli kitab belum diterapkan pada hisab otomatis.', 'The book model starts with hc′ = hc − parallax; refraction, dip, and semidiameter apply only when the initial result is positive. For scientific transparency, its base ephemeris still comes from Astronomy Engine; the book’s original crescent motion and illumination anomaly tables are not yet applied to the automatic calculation.')}</p></div></div>}
          <section className="book-table-track" aria-label={t('Jalur tabel kitab terpisah', 'Separate book-table track')}>
            <header><BookOpen size={19}/><div><span className="section-kicker">{t('HASIL TABEL KITAB · PERKIRAAN', 'BOOK-TABLE RESULT · ESTIMATE')}</span><h3>{t('Dari ijtimak sampai Nurul Hilal tabel', 'From conjunction to book-table illumination')}</h3></div></header>
            <p>{t('Jalur ini menyambungkan ijtimak, pemilihan hari, ghurub, tabel gerak, koreksi hilal dan Nurul Qamar dari sumber kitab. Waktu pengamatan dapat berbeda dari perbandingan modern di atas; angka tidak boleh dicampur atau dianggap keputusan awal bulan.', 'This track connects conjunction, day selection, sunset, motion tables, crescent corrections and Nurul Qamar from the book. Its observation time can differ from the modern comparison above; do not mix figures or treat them as a month declaration.')}</p>
            {kitab.tableTrack?.status === 'estimated' ? <>
              <dl className="book-table-track-metrics">
                <div><dt>{t('Pengamatan tabel','Table observation')}</dt><dd>{kitab.tableTrack.observationDate} · {kitab.tableTrack.sunsetLmt} LMT</dd></div>
                <div><dt>{t('Ijtimak tabel (UT≈UTC)','Table conjunction (UT≈UTC)')}</dt><dd>{kitab.tableTrack.conjunctionUtc}</dd></div>
                <div><dt>{t('Tinggi hilal terkoreksi','Corrected crescent altitude')}</dt><dd>{dms(kitab.tableTrack.altitude)}</dd></div>
                <div><dt>{t('Elongasi geosentris tabel','Table geocentric elongation')}</dt><dd>{dms(kitab.tableTrack.elongation)}</dd></div>
                <div><dt>{t('Nurul Hilal dari tabel','Book-table illumination')}</dt><dd>{kitab.tableTrack.illumination.toFixed(3)}%</dd></div>
              </dl>
              {kitab.tableTrack.observationDate !== isoDay(result.sunset, resultSite) && <p className="field-warning">{t('Periksa tanggal dan jam: jalur tabel memilih hari secara terpisah dari sunset perbandingan di atas.', 'Check date and time: the book track selects its day separately from the comparison sunset above.')}</p>}
              {Number.isFinite(kitab.tableTrack.deltaTBookApprox) && <p className="book-delta-note">{t('ΔT rumus pendekatan kitab hlm. 14–15 untuk tanggal ijtimak: ', 'Book approximate ΔT formula pp. 14–15 for the conjunction date: ')}<b>{kitab.tableTrack.deltaTBookApprox.toFixed(2)} {t('detik','seconds')}</b>. {t('Ditampilkan sebagai pembanding saja; konversi waktu hasil di atas tetap menggunakan ΔT Astronomy Engine. Ini bukan pengamatan ΔT.', 'Shown for comparison only; the time conversion above still uses Astronomy Engine ΔT. This is not an observed ΔT.')}</p>}
              <small>{t('Ghurub tabel tetap dan ghurub horizon hitung ulang dapat berbeda. ET≈TT, ΔT dari Astronomy Engine, UT≈UTC. Belum ada uji visibilitas kitab atau penetapan awal bulan.', 'Fixed-table sunset and recomputed horizon sunset may differ. ET≈TT, ΔT from Astronomy Engine, UT≈UTC. There is no book visibility verdict or official month determination.')}</small>
            </> : <p role="status" className="field-warning">{t('Jalur tabel tidak tersedia untuk parameter ini: ', 'Book-table track unavailable for these inputs: ')}{kitab.tableTrack?.reason || t('data tidak tersedia','data unavailable')}. {t('Hasil modern dan koreksi hibrida tetap tersedia; jangan menggantinya diam-diam dengan nilai lain.', 'Modern and hybrid results remain available; do not silently substitute other values.')}</p>}
            <a href="/sumber#batasan">{t('Baca sumber, batasan, dan contoh kitab', 'Read sources, limitations and book examples')}</a>
          </section>
          <div className="calculation-audit"><header><ShieldCheck size={18}/><div><b>{t('Jejak perhitungan','Calculation trace')}</b><small>{t('Sumber dan versi disimpan bersama hasil','Sources and versions are stored with the result')}</small></div><InfoTip title={t('Jejak audit','Audit trace')} label={t('Informasi jejak perhitungan','Calculation trace information')}>{t('Bagian ini membantu hasil dihitung ulang dan diperiksa. Jejak audit tidak mengubah nilai rumus.','This information makes the result reproducible and reviewable. Audit metadata does not alter formula values.')}</InfoTip></header><div><span><Database size={14}/><small>{t('Mesin modern','Modern engine')}</small><b>{result.audit.modernEngine}</b></span><span><BookOpen size={14}/><small>{t('Rujukan kitab','Book reference')}</small><b>{result.audit.kitabReference}</b></span><span><ShieldCheck size={14}/><small>{t('Status model kitab','Book-model status')}</small><b>{t('Hibrida · koreksi terverifikasi bertahap','Hybrid · incrementally verified corrections')}</b></span><span><MapPin size={14}/><small>{t('Sumber lokasi','Location source')}</small><b>{result.audit.locationSource==='gps'?`GPS${result.audit.locationAccuracy?` ±${Math.round(result.audit.locationAccuracy)} m`:''}`:result.audit.locationSource==='manual'?t('Input manual','Manual input'):t('Katalog PFI','PFI catalogue')}</b></span></div></div>
          <div className="hisab-conclusion"><CheckCircle2 size={20}/><div><b>{t('Kesimpulan bukan keputusan resmi', 'Conclusion is not an official decision')}</b><p>{t('Uji lokal memakai ambang 3° dan 6,4°. Tinggi modern adalah pusat Bulan toposentris dengan refraksi standar; tinggi hibrida memakai koreksi kitab. Keduanya memakai elongasi geosentris. Definisi tinggi berbeda; hasil bukan penetapan resmi.', 'The local test uses thresholds of 3° and 6.4°. Modern altitude is the refracted topocentric lunar centre; hybrid altitude uses book corrections. Both use geocentric elongation. The altitudes differ in definition; this is not an official determination.')}</p></div></div>
          {data.account?<div className="hisab-result-actions"><label className="pdf-layout-choice"><span>{t('Tata letak PDF','PDF layout')}</span><select value={exportLayout} onChange={event=>setExportLayout(event.target.value)}><option value="single">{t('1 kolom · satu lembar','1 column · single sheet')}</option><option value="two-column">{t('2 kolom · satu lembar','2 columns · single sheet')}</option><option value="auto">{t('Pintar · tambah halaman bila perlu','Smart · add pages when needed')}</option></select></label><button className="btn secondary" onClick={()=>exportReport(result,lang,'pdf',{layout:exportLayout,publisher:data.account,issuedAt:new Date().toISOString()}).catch(error=>tell(error.message))}><FileDown size={16}/>{t('Unduh PDF','Download PDF')}</button><button className="btn secondary" onClick={() => {
            const title = `Hisab ${bulanLabel} · ${result.loc.city || result.loc.site}`;
            const body = `Hasil perhitungan (simulasi, bukan rukyat terverifikasi).\n${title}\nLintang ${result.loc.lat}, bujur ${result.loc.lon}; elevasi ${result.loc.elev} m.\nTinggi hilal modern ${dms(modern.moon.alt)}; Ad-Durrul Aniq ${dms(kitab.topocentricAltitude)}; elongasi ${dms(kitab.elongation)}.\nPeriksa tanggal, metode, koordinat, elevasi, dan zona waktu sebelum menggunakan hasil.`;
            if (shareCalculation(title, body, 'hisab-rukyat')) go('komunitas'); else tell(t('Tidak dapat menyiapkan draf. Coba lagi.', 'Could not prepare draft. Try again.'));
          }}><Share2 size={16}/>{t('Terbitkan ke Komunitas', 'Publish to Community')}</button><button className="btn secondary" onClick={()=>navigator.clipboard?.writeText(`Hisab ${bulanLabel}: Modern ${dms(modern.moon.alt)}, Ad-Durrul Aniq ${dms(kitab.topocentricAltitude)}, elongasi ${dms(kitab.elongation)}`).then(()=>tell(t('Disalin ke clipboard.','Copied.')))}><Share2 size={16}/>{t('Bagikan','Share')}</button></div>:<div className="pdf-login-required"><ShieldCheck size={17}/><div><b>{t('Masuk diperlukan untuk menerbitkan PDF','Sign-in is required to publish a PDF')}</b><p>{t('PDF mencantumkan identitas penerbit. Penerbit bertanggung jawab memeriksa data sebelum menyebarkannya.','The PDF identifies its publisher. The publisher is responsible for reviewing the data before distribution.')}</p></div><button className="btn secondary" onClick={()=>open('auth')}>{t('Masuk','Sign in')}</button></div>}
        </section>;
      })()}

      <section className="hisab-advanced">
        <button type="button" className="hisab-advanced-launch" onClick={()=>setAdvancedOpen(true)} aria-haspopup="dialog"><BookOpen size={19}/><span><b>{t('Metode dan lembar kerja lanjutan','Methods and advanced worksheets')}</b><small>{t('Pilih satu tujuan di button sheet; Hisab utama tidak memerlukan isian tambahan.','Choose one goal in the bottom sheet; the main calculation needs no extra inputs.')}</small></span><ArrowRight size={18}/></button>
        {createPortal(<div className="hisab-advanced-sheet-backdrop" hidden={!advancedOpen} onMouseDown={event=>{if(event.target===event.currentTarget)setAdvancedOpen(false)}}>
          <section className="hisab-advanced-sheet" role="dialog" aria-modal={advancedOpen ? 'true' : undefined} aria-labelledby="hisab-advanced-sheet-title">
            <header className="hisab-advanced-sheet-header"><div><small>{t('LABORATORIUM KITAB','BOOK LABORATORY')}</small><h2 id="hisab-advanced-sheet-title">{t('Metode & kerja lanjutan','Methods & advanced worksheets')}</h2></div><button type="button" onClick={()=>setAdvancedOpen(false)} aria-label={t('Tutup lembar lanjutan','Close advanced worksheets')}><X size={20}/></button></header>
            <div className="hisab-advanced-content">
      <section className="hisab-method-guide" aria-label={t('Panduan lembar kerja','Worksheet guide')}>
        <h3>{t('Mulai dari mana?', 'Where to start?')}</h3>
        <ol>
          <li>{t('Untuk hasil cepat, pilih bulan dan lokasi di atas, periksa elevasi serta zona waktu, lalu tekan Hitung Sekarang. Ini perbandingan modern dengan koreksi kitab hibrida, bukan penetapan resmi.', 'For a quick result, choose the month and location above, check elevation and time zone, then calculate. This compares modern astronomy with hybrid book corrections, not an official determination.')}</li>
          <li>{t('Untuk tabel kitab, mulai dari Rangkaian Hilal atau Data Matahari dan Bulan. Periksa tahun/tanggal tabel, waktu LMT, dan bujur; kemudian ikuti hasilnya ke lembar horizon. Jangan campurkan data dari waktu berbeda.', 'For book tables, start with the Crescent Chain or Sun and Moon Data. Check table year/date, LMT and longitude, then continue to the horizon worksheet. Do not mix inputs from different instants.')}</li>
          <li>{t('Lembar Nurul Hilal memerlukan elongasi serta anomali Bulan dan Matahari pada waktu pengamatan yang sama. Lembar gerhana memerlukan elemen tabel peristiwa yang sama dan ΔT; keduanya belum otomatis terhubung ke hasil utama.', 'The crescent illumination worksheet needs elongation and lunar/solar anomalies at the same observation time. Eclipse worksheets need elements from the same event row and ΔT; neither is automatically connected to the main result.')}</li>
        </ol>
        <p>{t('Rujukan primer: terjemahan Ad-Durrul Aniq; catatan status implementasi dan batasannya tercatat terpisah. Jangan menafsirkan lembar terpisah sebagai metode kitab yang sudah lengkap.', 'Primary source: Ad-Durrul Aniq translation; implementation status and limitations are documented separately. Do not treat separate worksheets as a complete book method.')}</p>
        <div className="hisab-method-links"><a href="/referensi/terjemah-ad-durrul-aniq.pdf" target="_blank" rel="noreferrer">{t('Baca kitab sumber (PDF)', 'Read source book (PDF)')}</a><a href="/sumber#batasan">{t('Status metode dan halaman sumber', 'Method status and source pages')}</a></div>
      </section>
      <aside className="hisab-method-info" aria-label={t('Sumber dan batasan hisab', 'Calculation sources and limitations')}>
        <strong>{t('Ad-Durrul Aniq masih hibrida', 'Ad-Durrul Aniq is still hybrid')}</strong>
        <p>{t('Ijtimak memakai tabel kitab; data dasar hilal dan iluminasi masih memakai Astronomy Engine. Hasil bukan penetapan resmi awal bulan.', 'Conjunction uses the book tables; the underlying crescent data and illumination still use Astronomy Engine. Results are not an official month declaration.')}</p>
        <details><summary>{t('Lihat sumber, rumus, dan bagian yang belum tersedia', 'View sources, formulas, and unavailable features')}</summary>
          <ul>
            <li>{t('Ijtimak: tabel dan delapan ta’dil kitab hlm. 224–231. ET didekati TT; konversi ΔT menggunakan Astronomy Engine dan UT didekati UTC. Ijtimak kitab ditampilkan terpisah, tidak dipakai untuk data hilal.', 'Conjunction: book tables and eight corrections, pp. 224–231. ET is approximated as TT; Astronomy Engine supplies ΔT and UT is approximated as UTC. The book conjunction is shown separately and does not drive crescent data.')}</li>
            <li>{t('Hilal: posisi dasar dan Matahari terbenam memakai Astronomy Engine; koreksi tinggi dan parameter hilal menggunakan rumus kitab hlm. 28–29, 41–43.', 'Crescent: base positions and sunset use Astronomy Engine; altitude corrections and crescent parameters use the book formulas on pp. 28–29, 41–43.')}</li>
            <li>{t('Perbandingan utama masih memakai iluminasi modern. Jalur tabel kitab kini dihitung dan ditampilkan terpisah dengan tanggal serta ghurubnya sendiri; tidak menggantikan nilai perbandingan hibrida. Metode gerhana kitab belum otomatis.', 'The main comparison still uses modern illumination. A separate book-table track now shows its own date and sunset; it does not replace the hybrid comparison values. Book eclipse methods are not automated.')}</li>
            <li>{t('Buka tab Ad-Durrul Aniq setelah menghitung untuk melihat delapan ta’dil, rumus, dan rujukannya.', 'After calculating, open the Ad-Durrul Aniq tab to see the eight corrections, formulas, and references.')}</li>
          </ul>
        </details>
      </aside>

      <div className="hisab-workflow" aria-label={t('Pilih alur lanjutan','Choose advanced workflow')}>
        <div className="hisab-workflow-head"><b>{t('Pilih satu tujuan, bukan isi semua formulir','Choose one goal, not every worksheet')}</b><p>{t('Hisab utama di atas sudah dapat dipakai tanpa langkah ini. Lembar di bawah adalah jalur kitab terpisah atau alat pemeriksaan manual; masukan lama tetap tersimpan saat berpindah tab.', 'The main result above needs none of these steps. The worksheets below are a separate book track or manual inspection tools; inputs are retained when switching tabs.')}</p></div>
        <div className="hisab-workflow-tabs" role="tablist" aria-label={t('Tujuan lembar kerja','Worksheet goal')}>
          {advancedTabs.map(([id,label])=><button type="button" role="tab" key={id} id={`hisab-workflow-tab-${id}`} aria-controls={`hisab-workflow-panel-${id}`} aria-selected={advancedStep===id} tabIndex={advancedStep===id?0:-1} className={advancedStep===id?'active':''} onClick={()=>setAdvancedStep(id)} onKeyDown={event=>navigateAdvancedTab(event,id)}>{label}</button>)}
        </div>
        <section role="tabpanel" id="hisab-workflow-panel-guide" aria-labelledby="hisab-workflow-tab-guide" hidden={advancedStep!=='guide'} className="hisab-workflow-panel"><h3>{t('Apa yang ingin dihitung?','What would you like to calculate?')}</h3><p>{t('Untuk hasil awal bulan, gunakan tombol Hitung Sekarang di atas. Untuk memeriksa rantai tabel kitab, pilih Rangkaian tabel hilal. Data Matahari & Bulan menunjukkan setiap koreksi tabel; Nurul Hilal manual butuh argumen pada waktu yang sama. Gerhana masih lembar elemen manual dan bukan prediksi otomatis.', 'For the main new-month result, use Calculate above. To inspect the book-table chain, choose Crescent table chain. Sun & Moon data shows individual table corrections; manual illumination requires arguments for the same instant. Eclipses are manual-element worksheets, not automatic predictions.')}</p><p>{t('Tidak ada keharusan menyelesaikan semua tab; hasil dari waktu/metode berbeda tidak boleh digabung tanpa pemeriksaan.', 'There is no need to complete every tab; never combine results from different instants or models without checking.')}</p></section>
        <section role="tabpanel" id="hisab-workflow-panel-chain" aria-labelledby="hisab-workflow-tab-chain" hidden={advancedStep!=='chain'} className="hisab-workflow-panel"><p>{t('Jalur tabel kitab terpisah. Bila Hisab utama sudah dihitung, gunakan “Isi dari hasil Hisab di atas”, periksa lokasinya, lalu hitung.', 'Separate book-table track. After the main calculation, use “Fill from Hisab result above”, check the location, then calculate.')}</p><HilalChain t={t} expanded seed={result?.period && result?.loc ? {year:result.period.year,month:result.period.month,lat:result.loc.lat,lon:result.loc.lon,elev:result.loc.elev,offset:result.loc.offset} : null}/></section>
        <section role="tabpanel" id="hisab-workflow-panel-solar-lunar" aria-labelledby="hisab-workflow-tab-solar-lunar" hidden={advancedStep!=='solar-lunar'} className="hisab-workflow-panel"><p>{t('Tahap inspeksi: turunkan gerak tabel lalu periksa koreksi Matahari/Bulan dan horizon. Isi manual hanya bila memiliki data tabel untuk waktu yang sama.', 'Inspection step: derive table motion, then check Sun/Moon and horizon corrections. Enter manual values only when you have table data for the same instant.')}</p><HilalTableManual t={t} expanded/></section>
        <section role="tabpanel" id="hisab-workflow-panel-illumination" aria-labelledby="hisab-workflow-tab-illumination" hidden={advancedStep!=='illumination'} className="hisab-workflow-panel"><p>{t('Lembar pembanding terpisah; butuh elongasi dan anomali Bulan/Matahari pada waktu pengamatan yang sama.', 'Separate comparison worksheet; requires elongation and lunar/solar anomalies at the same observation instant.')}</p><NurulHilalManual t={t} expanded/></section>
        <section role="tabpanel" id="hisab-workflow-panel-solar-eclipse" aria-labelledby="hisab-workflow-tab-solar-eclipse" hidden={advancedStep!=='solar-eclipse'} className="hisab-workflow-panel"><p>{t('Masukkan satu baris elemen gerhana Matahari yang sesuai dari kitab; belum ada prediksi otomatis atau klasifikasi lokal lengkap.', 'Enter one matching book-table solar eclipse element row; there is no automatic prediction or complete local classification.')}</p><SolarEclipseBookManual t={t} expanded/></section>
        <section role="tabpanel" id="hisab-workflow-panel-lunar-eclipse" aria-labelledby="hisab-workflow-tab-lunar-eclipse" hidden={advancedStep!=='lunar-eclipse'} className="hisab-workflow-panel"><p>{t('Masukkan satu baris elemen gerhana Bulan dari kitab; periksa ΔT dan satuan sebelum menghitung.', 'Enter one lunar eclipse element row from the book; check ΔT and units before calculating.')}</p><LunarEclipseBookManual t={t} expanded/></section>
      </div>

            </div>
          </section>
        </div>, document.body)}
      </section>

    </div>
  );
}
