/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useState, useMemo, useEffect } from 'react';
import { usePFI } from '../state.jsx';
import { lunar, position, localTime, sunsetTime, zlabel, SITES, eclipseTimeline, dateFmt, clock, meetsMabims, isoDay } from '../lib/astro.js';
import { projectWesternSky } from '../lib/westernSky.js';
import { Moon, Sun, Play, Compass, Crosshair, Orbit, Telescope, Eclipse, Timer, Info } from 'lucide-react';

export default function Astronomi() {
  const { data, t, tell } = usePFI();
  const [simulationSite, setSimulationSite] = useState(null);
  const siteId = simulationSite ?? data.site ?? 'tasik';
  const [tanggal, setTanggal] = useState(() => isoDay(new Date(), SITES.find(item => item.id === data.site) || SITES[0]));
  const [waktu, setWaktu] = useState('18:00');
  const [liveNow, setLiveNow] = useState(() => new Date());
  const site = SITES.find((item) => item.id === siteId) || SITES[0];
  useEffect(() => { const timer = setInterval(() => setLiveNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  const instant = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
    const calendarDate = new Date(`${tanggal}T12:00:00Z`);
    if (!Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0,10) !== tanggal) return null;
    const value = localTime(tanggal, waktu, site);
    return Number.isFinite(value.getTime()) ? value : null;
  }, [tanggal, waktu, site]);
  const liveEclipses = useMemo(() => eclipseTimeline(liveNow, site), [liveNow, site]);
  const liveEvent = liveEclipses.find((event) => event.active);
  const inProgressBelowHorizon = !liveEvent && liveEclipses.some((event) => event.withinContacts);
  const displayedEclipses = liveEvent ? [liveEvent] : liveEclipses;
  const observation = useMemo(() => {
    if (!instant) return null;
    try {
      const moon = lunar(instant);
      const moonPosition = position('Moon', instant, site);
      const sunPosition = position('Sun', instant, site);
      return { moon, moonPosition, sunPosition };
    } catch { return null; }
  }, [instant, site]);
  const moon = observation?.moon;
  const simulasi = observation?.moonPosition;
  const moonPoint = projectWesternSky(simulasi);
  const sunPoint = projectWesternSky(observation?.sunPosition);
  const formatAngle = (value, digits = 2) => Number.isFinite(value) ? `${value.toFixed(digits)}°` : '—';
  const sunsetCriteria = useMemo(() => {
    const sunset = sunsetTime(tanggal, site);
    if (!sunset) return null;
    try {
      const sunsetMoon = position('Moon', sunset, site);
      const sunsetPhase = lunar(sunset);
      return { sunset, altitude: sunsetMoon.alt, elongation: sunsetPhase.elongation, meets: meetsMabims(sunsetMoon.alt, sunsetPhase.elongation) };
    } catch { return null; }
  }, [tanggal, site]);
  const meets = sunsetCriteria?.meets === true;

  return (
    <div className="page-wrap astronomy-page page-enter">
      <header className="science-page-head page-head">
        <div><div className="eyebrow"><i /> {t('LABORATORIUM ASTRONOMI', 'ASTRONOMY LABORATORY')}</div><h1>{t('Simulasi hilal', 'Crescent simulation')}</h1><p>{t('Telaah posisi bulan terhadap horizon secara kontekstual dari lokasi pengamatan.', 'Study the moon position against the horizon in context from your observation site.')}</p></div>
        <span className={`criteria-status ${meets ? 'pass' : ''}`} title={t('Uji lokal saat sunset: tinggi pusat Bulan toposentris dengan refraksi standar dan elongasi geosentris. Bukan penetapan resmi.','Local sunset test: refracted topocentric lunar-centre altitude and geocentric elongation. Not an official determination.')}><i />{!sunsetCriteria?t('Data sunset tidak tersedia','Sunset data unavailable'):meets ? t('Memenuhi ambang MABIMS saat sunset', 'Meets MABIMS thresholds at sunset') : t('Belum memenuhi ambang MABIMS saat sunset', 'Below MABIMS thresholds at sunset')}</span>
      </header>

      <div className="astronomy-workspace">
        <section className="card simulation-controls">
          <div className="card-header"><div><span className="section-kicker">{t('PARAMETER', 'PARAMETERS')}</span><h2>{t('Kondisi pengamatan', 'Observation conditions')}</h2></div><Crosshair size={20} /></div>
          <div className="card-body simulation-form">
            <div className="field"><label htmlFor="astronomi-date">{t('Tanggal', 'Date')}</label><input id="astronomi-date" type="date" value={tanggal} onChange={(event) => setTanggal(event.target.value)} /></div>
            <div className="field"><label htmlFor="astronomi-time">{t('Waktu lokal', 'Local time')}</label><select id="astronomi-time" value={waktu} onChange={(event) => setWaktu(event.target.value)}>{[17, 18, 19, 20, 21].map((hour) => <option key={hour} value={`${hour}:00`}>{String(hour).padStart(2, '0')}:00 {zlabel(site)}</option>)}</select></div>
            <div className="field"><label htmlFor="astronomi-site">{t('Lokasi observasi', 'Observation site')}</label><select id="astronomi-site" value={siteId} onChange={(event) => setSimulationSite(event.target.value === (data.site || 'tasik') ? null : event.target.value)}>{SITES.map((item) => <option key={item.id} value={item.id}>{item.city}, {item.region}</option>)}</select></div>
            <div className="astronomy-site-sync" role="status">{simulationSite === null ? <span>{t('Mengikuti lokasi utama.','Following the main location.')}</span> : <><span>{t('Lokasi simulasi dipilih terpisah dari lokasi utama.','The simulation location is selected separately from the main location.')}</span><button type="button" onClick={()=>setSimulationSite(null)}>{t('Ikuti lokasi utama','Follow main location')}</button></>}</div>
            <button className="btn primary full" disabled={!observation} onClick={() => tell(t('Simulasi diperbarui.', 'Simulation updated.'))}><Play size={17} />{t('Perbarui simulasi', 'Update simulation')}</button>
            {!observation && <p className="simulation-error" role="alert">{t('Tanggal atau data posisi tidak tersedia. Periksa tanggal dan coba lagi.', 'Date or position data is unavailable. Check the date and try again.')}</p>}
          </div>
          <div className="simulation-note"><Telescope size={16} /><span>{t('Uji ini hanya membandingkan tinggi pusat Bulan dan elongasi saat sunset; bukan pendeteksi hilal baru dan tidak memeriksa kedekatan ijtimak. Penetapan resmi mengikuti sidang isbat.', 'This only compares lunar-centre altitude and elongation at sunset; it does not detect a new crescent or check proximity to conjunction. Official determination remains subject to the isbat session.')}</span></div>
        </section>

        <div className="sky-panel"><section className="sky-viewport" aria-label={t('Diagram posisi hilal', 'Crescent position diagram')}>
          <div className="sky-stars" /><div className="sky-grid" />
          <div className="sky-label"><span>{t('HORIZON BARAT', 'WESTERN HORIZON')}</span><b>{site.city} · {waktu} {zlabel(site)}</b></div>
          {sunPoint && <Sun className="setting-sun" size={32} aria-label={t('Posisi Matahari', 'Sun position')} style={{left:`${sunPoint.left}%`, bottom:`${sunPoint.bottom}%`}} />}
          {moonPoint && <><div className="simulated-moon" role="img" aria-label={t('Posisi Bulan dalam bidang barat', 'Moon position in western field')} style={{ left:`${moonPoint.left}%`, bottom:`${moonPoint.bottom}%` }}><small>{formatAngle(simulasi.alt)}</small></div><div className="altitude-guide" aria-hidden="true" style={{left:`${moonPoint.left}%`,height:`${moonPoint.bottom-8}%`}}><span>{t('tinggi', 'altitude')}</span></div></>}
          <div className="horizon-line"><span>240°</span><span>270° W</span><span>300°</span></div>
          <div className="viewport-legend"><span><i className="moon-dot" />{t('Bulan', 'Moon')}</span><span><i className="sun-dot" />{t('Matahari', 'Sun')}</span></div>
        </section>
          <p className="sky-projection-note">{t('Skema 240°–300° dari utara; tinggi 0°–90°. Titik di luar bidang atau di bawah ufuk tidak ditampilkan. Penanda bukan bentuk fase atau prediksi keterlihatan.', 'Schematic 240°–300° from north; altitude 0°–90°. Points outside the field or below the horizon are not shown. Markers do not depict phase or predict visibility.')}{observation && !moonPoint && <b>{t(' Bulan di luar bidang atau di bawah ufuk.', ' Moon is outside the field or below the horizon.')}</b>}</p>
        </div>
      </div>

      <section className="science-metrics" aria-label={t('Hasil simulasi', 'Simulation results')}>
        <article><span><Moon size={17} />{t('Tinggi hilal', 'Crescent height')}</span><b>{formatAngle(simulasi?.alt)}</b><small>{t('terhadap horizon', 'above horizon')}</small></article>
        <article><span><Compass size={17} />{t('Azimut', 'Azimuth')}</span><b>{formatAngle(simulasi?.az)}</b><small>{t('arah kompas', 'compass bearing')}</small></article>
        <article><span><Orbit size={17} />{t('Elongasi', 'Elongation')}</span><b>{formatAngle(moon?.elongation, 1)}</b><small>{t('bulan–matahari', 'moon–sun')}</small></article>
        <article><span><Crosshair size={17} />{t('Jarak bulan', 'Moon distance')}</span><b>{Number.isFinite(simulasi?.dist) ? Math.round(simulasi.dist).toLocaleString('id-ID') : '—'}</b><small>km</small></article>
      </section>

      <section className="card technical-readout"><div className="card-header"><div><span className="section-kicker">{t('DATA TEKNIS', 'TECHNICAL DATA')}</span><h2>{t('Koordinat ekuatorial', 'Equatorial coordinates')}</h2></div></div><div className="technical-grid"><div><small>{t('Asensio rekta (jam sideris)', 'Right ascension (sidereal hours)')}</small><b>{Number.isFinite(simulasi?.ra) ? `${simulasi.ra.toFixed(2)} h` : '—'}</b></div><div><small>Declination</small><b>{formatAngle(simulasi?.dec)}</b></div><div><small>{t('Iluminasi', 'Illumination')}</small><b>{Number.isFinite(moon?.illumination) ? `${moon.illumination.toFixed(1)}%` : '—'}</b></div><div><small>{t('Kriteria saat sunset', 'Criteria at sunset')}</small><b>{sunsetCriteria?`${sunsetCriteria.altitude.toFixed(1)}° / ${sunsetCriteria.elongation.toFixed(1)}°`:'—'}</b></div></div></section>

      <section className="eclipse-lab" aria-label={t('Simulasi gerhana mendatang', 'Upcoming eclipse simulation')}>
        <header><div><span className="section-kicker">{liveEvent ? t('GERHANA SEDANG TERJADI', 'ECLIPSE IN PROGRESS') : inProgressBelowHorizon ? t('KONTAK MODEL BERLANGSUNG','MODEL CONTACTS IN PROGRESS') : t('MODEL GERHANA', 'ECLIPSE MODEL')}</span><h2>{liveEvent ? t('Pantauan waktu nyata', 'Real-time monitoring') : inProgressBelowHorizon ? t('Gerhana di bawah ufuk', 'Eclipse below the horizon') : t('Gerhana berikutnya', 'Upcoming eclipses')}</h2><p>{liveEvent ? t('Posisi bayangan mengikuti waktu mulai, puncak, dan selesai dari data astronomi lokasi ini.', 'Shadow position follows the astronomical start, peak, and end times for this location.') : inProgressBelowHorizon ? t('Kontak model sedang berlangsung, tetapi pusat benda berada di bawah ufuk lokasi ini.','Model contacts are in progress, but the centre of the body is below the local horizon.') : t('Tidak ada kontak model dengan pusat benda di atas ufuk saat ini; gerakan berikut adalah ilustrasi edukatif.', 'No model contacts have the body centre above the horizon now; the following motion is an educational illustration.')}</p></div><Eclipse size={25}/></header>
        <div className={`eclipse-model-grid ${liveEvent ? 'is-live' : ''}`}>{displayedEclipses.map((event) => {
          const solar = event.body === 'Sun'; const eventDate = event.peak || event.date;
          return <article className={`eclipse-model ${solar ? 'solar' : 'lunar'} ${event.active ? 'live' : ''}`} key={event.body}>
            <div className="eclipse-stage" aria-hidden="true"><div className="eclipse-stars"/><div className="eclipse-light-disc">{solar ? <Sun size={44}/> : <Moon size={44}/>}</div><div className="eclipse-shadow-disc" style={event.active ? {'--eclipse-progress': event.progress} : undefined}/>{event.active && <b className="live-eclipse-label">LIVE · {Math.round(event.progress*100)}% {t('durasi','duration')}</b>}</div>
            <div className="eclipse-copy"><span>{event.active ? t('SEDANG TERJADI','IN PROGRESS') : solar ? t('GERHANA MATAHARI','SOLAR ECLIPSE') : t('GERHANA BULAN','LUNAR ECLIPSE')}</span><h3>{event.kind || t('Gerhana', 'Eclipse')}</h3><div><Timer size={13}/><b>{dateFmt(eventDate, site, data.lang, {day:'numeric',month:'long',year:'numeric'})}</b><small>{clock(eventDate, site)} {zlabel(site)}</small></div><dl className="eclipse-contacts"><div><dt>{t('Mulai','Start')}</dt><dd>{clock(event.start,site)}</dd></div><div><dt>{t('Puncak','Peak')}</dt><dd>{clock(event.peak,site)}</dd></div><div><dt>{t('Selesai','End')}</dt><dd>{clock(event.end,site)}</dd></div></dl>{event.contacts?.totalBegin&&<p>{t('Fase total/cincin','Total/annular phase')}: <strong>{clock(event.contacts.totalBegin,site)}–{clock(event.contacts.totalEnd,site)} {zlabel(site)}</strong></p>}{event.body==='Moon'&&event.contacts?.partialBegin&&<p>{t('Fase sebagian','Partial phase')}: <strong>{clock(event.contacts.partialBegin,site)}–{clock(event.contacts.partialEnd,site)} {zlabel(site)}</strong></p>}{event.visible===false&&<p className="not-visible">{t('Pusat benda tidak berada di atas ufuk selama interval kontak menurut model; ini bukan kepastian keterlihatan.','The centre is not above the horizon during the model contact interval; this does not establish actual visibility.')}</p>}{event.visible===null&&<p className="not-visible">{t('Pemeriksaan ufuk sepanjang interval tidak dapat dipastikan.','The horizon check over the interval is inconclusive.')}</p>}{event.withinContacts&&!event.active&&<p className="not-visible">{t('Gerhana sedang berlangsung, tetapi pusat benda tidak di atas ufuk lokasi ini.','The eclipse is in progress, but the centre of the body is not above the local horizon.')}</p>}{event.active && <p>{t('Fase model perkiraan', 'Estimated model phase')}: <strong>{({contact:t('Kontak / batas','Contact / boundary'),penumbral:t('Penumbra','Penumbral'),partial:t('Sebagian','Partial'),total:t('Total','Total'),annular:t('Cincin','Annular')})[event.geometricPhase] || '—'}</strong> · {clock(liveNow,site)}:{String(liveNow.getSeconds()).padStart(2,'0')} {zlabel(site)}</p>}{Number.isFinite(event.obscuration) && <p>{solar ? t('Luas piringan Matahari tertutup saat puncak lokal','Solar disc area covered at local peak') : t('Luas piringan Bulan dalam umbra saat puncak global','Lunar disc area in the umbra at global peak')} <strong>{(event.obscuration*100).toFixed(2)}%</strong>{!solar && event.kind==='penumbral' && <small> · {t('Penumbra tidak termasuk','Penumbra excluded')}</small>}</p>}{!solar && <p>{t('Kontak Bulan diperkirakan simetris dari durasi rata-rata model; ukuran bayangan dan atmosfer memengaruhi hasil.','Lunar contacts are estimated symmetrically from the model’s average duration; shadow size and atmosphere affect the result.')}</p>}</div>
          </article>;
        })}</div>
        <p className="sky-projection-note">{t('Status ufuk memakai pusat benda dan refraksi standar pada model; tidak memperhitungkan medan, cuaca, kondisi cahaya atau keterlihatan tepi piringan.','Horizon status uses the body centre and model-standard refraction; terrain, weather, sky brightness and visibility of the limb are not included.')}</p>
        <div className={`eclipse-disclaimer ${liveEvent ? 'live' : ''}`}><Info size={15}/>{liveEvent ? t('Mode waktu nyata aktif. Animasi bebas dihentikan; data fase tetap dihitung dari waktu kontak astronomi.', 'Real-time mode is active. Motion may be disabled; phase data remains calculated from astronomical contact times.') : t('Visual bergerak adalah ilustrasi siklus, bukan skala lintasan atau durasi kontak gerhana.', 'The moving visual is a cycle illustration, not a scale model of eclipse path or contact duration.')}</div>
      </section>
    </div>
  );
}
