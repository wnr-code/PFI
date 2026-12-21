import React, { useState } from 'react';
import { horizonHilalKitab } from '../lib/adDurrulHorizon.js';

export function HilalHorizonKitab({ t, motion, initialST, initialLongitude }) {
  const [fields, setFields] = useState({ST:initialST, longitude:initialLongitude, latitude:'', elevation:''});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  function calculate(event) {
    event.preventDefault();
    try {
      if (Object.values(fields).some(value => String(value).trim() === '')) throw new Error('missing');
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
    <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{entries.map(([name,label,min,max])=><label key={name}>{label}<input type="number" step="any" min={min} max={max} value={fields[name]} onChange={e=>{setFields({...fields,[name]:e.target.value});setResult(null);setError('');}} /></label>)}</div><button type="submit" className="btn secondary">{t('Hitung horizon dari tabel kitab','Calculate horizon from book tables')}</button></form>
    {error && <p className="nurul-manual-error" role="alert">{error}</p>}
    {result && <div className="nurul-manual-result" role="status"><strong>{t('Hasil horizon tabel kitab','Book-table horizon results')}</strong><dl className="hilal-manual-results">{[
      [t('Tinggi Matahari hm','Solar altitude hm'),result.hm,'°'],[t('Azimut Matahari','Solar azimuth'),result.azSun,'°'],[t('Tinggi Bulan hc','Lunar altitude hc'),result.hc,'°'],[t('Azimut Bulan','Lunar azimuth'),result.azMoon,'°'],[t('hc − paralaks','hc − parallax'),result.afterParallax,'°'],[t('Tinggi terkoreksi hc′','Corrected altitude hc′'),result.hcPrime,'°'],[t('Elongasi geosentris Elo','Geocentric elongation Elo'),result.elongation,'°'],[t('Elo′ rumus kitab','Book-formula Elo′'),result.elongationBook,'°'],[t('Nurul Hilal tabel kitab','Book-table illumination'),result.illumination.percent,'%'],[t('Jarak sudut C','Angular distance C'),result.angularDistance,'°'],[t('Ghurub hitung ulang','Recomputed sunset'),result.sunsetLmtHours,t(' jam LMT',' LMT hours')]
    ].map(([label,value,unit])=><div key={label}><dt>{label}</dt><dd>{value.toFixed(4)}{unit}</dd></div>)}</dl><small>{t('Elo′ mengikuti rumus kitab dan bukan sudut dua vektor toposentris modern. Nilai ghurub hitung ulang dapat berbeda dari waktu perkiraan yang dipakai untuk tabel gerak.','Elo′ follows the book formula, not a modern two-vector topocentric separation. Recomputed sunset may differ from the estimate used for motion tables.')}</small></div>}
  </details>;
}
