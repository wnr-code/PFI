import React, { useState } from 'react';
import { horizonHilalKitab } from '../lib/adDurrulHorizon.js';

export function HilalHorizonKitab({ t, motion, initialST, initialLongitude, initialSite = null, bindMotion = false }) {
  const [fields, setFields] = useState({ST:initialST, longitude:initialLongitude, latitude:initialSite ? String(initialSite.latitude) : '', elevation:initialSite ? String(initialSite.elevation) : ''});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  function calculate(event) {
    event.preventDefault();
    try {
      if (Object.values(fields).some(value => String(value).trim() === '')) throw new Error('missing');
      if (bindMotion && (Number(fields.ST)!==Number(initialST) || Number(fields.longitude)!==Number(initialLongitude) || (initialSite && (Number(fields.latitude)!==initialSite.latitude || Number(fields.elevation)!==initialSite.elevation)))) throw new Error(t('Waktu najmi dan lokasi harus sesuai sumber gerak/ghurub. Ubah data sumber dan hitung ulang.','Sidereal time and site must match the motion/sunset source. Change the source data and recalculate.'));
      setResult(horizonHilalKitab({motion:{...motion,ST:Number(fields.ST)},latitude:Number(fields.latitude),longitude:Number(fields.longitude),elevation:Number(fields.elevation)}));
      setError('');
    } catch (e) { setResult(null); setError(e.message === 'missing' ? t('Isi semua parameter untuk waktu dan lokasi yang sama.', 'Fill all parameters for the same time and location.') : e.message); }
  }
  const entries = [
    ['ST',t('Waktu najmi ST (°)','Sidereal time ST (°)'),0,360],
    ['latitude',t('Lintang (°; utara positif)','Latitude (°; north positive)'),-90,90],
    ['longitude',t('Bujur (°; timur positif)','Longitude (°; east positive)'),-180,180],
    ['elevation',t('Elevasi (m)','Elevation (m)'),0,9000],
  ];
  return <details className="hilal-motion">
    <summary>{t('Lanjutkan ke data horizon kitab','Continue to book horizon data')}</summary>
    <p>{t('Gunakan ST dan data gerak pada perkiraan ghurub LMT serta lokasi yang sama. Matahari dihitung kembali dari data gerak; ini lembar tabel kitab, bukan keputusan awal bulan atau pengganti ephemeris presisi.','Use ST and motion data at the estimated local-mean sunset for the same site. Solar sunset geometry is recomputed from that motion; this is a book worksheet, not a month decision or precision ephemeris.')}</p>
    {bindMotion && <p>{t('ST dan bujur terikat pada data gerak yang dihitung. Jika ghurub dipilih dari tabel, lintang dan elevasi juga terikat. Ubah pada sumber dan hitung ulang agar semua data tetap untuk lokasi dan waktu yang sama.','ST and longitude are bound to the calculated motion data. When sunset came from the table, latitude and elevation are also bound. Change the source and recalculate so all data refer to the same site and time.')}</p>}
    <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{entries.map(([name,label,min,max])=><label key={name}>{label}<input type="number" step="any" min={min} max={max} readOnly={bindMotion && (['ST','longitude'].includes(name) || (Boolean(initialSite) && ['latitude','elevation'].includes(name)))} value={fields[name]} onChange={e=>{setFields({...fields,[name]:e.target.value});setResult(null);setError('');}} /></label>)}</div><button type="submit" className="btn secondary">{t('Hitung horizon dari tabel kitab','Calculate horizon from book tables')}</button></form>
    {error && <p className="nurul-manual-error" role="alert">{error}</p>}
    {result && <div className="nurul-manual-result" role="status"><strong>{t('Hasil horizon tabel kitab','Book-table horizon results')}</strong><dl className="hilal-manual-results">{[
      [t('Tinggi Matahari hm','Solar altitude hm'),result.hm,'°'],[t('Azimut Matahari','Solar azimuth'),result.azSun,'°'],[t('Tinggi Bulan hc','Lunar altitude hc'),result.hc,'°'],[t('Azimut Bulan','Lunar azimuth'),result.azMoon,'°'],[t('Beda azimut z kitab','Book azimuth difference z'),result.z,'°'],[t('hc − paralaks','hc − parallax'),result.afterParallax,'°'],[t('Tinggi terkoreksi hc′','Corrected altitude hc′'),result.hcPrime,'°'],[t('Elongasi geosentris Elo','Geocentric elongation Elo'),result.elongation,'°'],[t('Elo′ rumus kitab','Book-formula Elo′'),result.elongationBook,'°'],[t('Nurul Hilal tabel kitab','Book-table illumination'),result.illumination.percent,'%'],[t('Jarak sudut C','Angular distance C'),result.angularDistance,'°'],[t('Ghurub hitung ulang','Recomputed sunset'),result.sunsetLmtHours,t(' jam LMT',' LMT hours')]
    ].map(([label,value,unit])=><div key={label}><dt>{label}</dt><dd>{value.toFixed(4)}{unit}</dd></div>)}</dl>{result.azimuthComparison.crossesSeam&&<p>{t('Azimut melintasi 0°: z adalah pengurangan langsung sesuai rumus cetak. Selisih terpendek hanya diagnostik; jangan menyimpulkan arah fisik dari tanda z saja.','Azimuths straddle 0°: z is the direct subtraction in the printed formula. The shortest difference is diagnostic only; do not infer physical direction solely from the sign of z.')} {result.azimuthComparison.shortest.toFixed(4)}°</p>}<small>{t('Elo′ mengikuti rumus kitab dan bukan sudut dua vektor toposentris modern. Nilai ghurub hitung ulang dapat berbeda dari waktu perkiraan yang dipakai untuk tabel gerak.','Elo′ follows the book formula, not a modern two-vector topocentric separation. Recomputed sunset may differ from the estimate used for motion tables.')}</small></div>}
  </details>;
}
