import React, {useState} from 'react';
import {rangkaianHilalKitab} from '../lib/adDurrulChain.js';

export function HilalChain({t, seed = null}) {
  const [fields,setFields]=useState({year:'',month:'',latitude:'',longitude:'',elevation:'',zone:''});
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const applySeed = () => {
    if (!seed) return;
    setFields({year:String(seed.month === 1 ? seed.year - 1 : seed.year),month:String(seed.month === 1 ? 12 : seed.month - 1),latitude:String(seed.lat),longitude:String(seed.lon),elevation:String(seed.elev),zone:String(seed.offset)});
    setResult(null); setError('');
  };
  const entries=[['year',t('Tahun bulan berakhir (H)','Ending month year (AH)'),-180,1799,1],['month',t('Bulan berakhir (1–12)','Ending month (1–12)'),1,12,1],['latitude',t('Lintang rangkaian (°; utara positif)','Chain latitude (°; north positive)'),-90,90,'any'],['longitude',t('Bujur rangkaian (°; timur positif)','Chain longitude (°; east positive)'),-180,180,'any'],['elevation',t('Elevasi rangkaian (m)','Chain elevation (m)'),0,9000,'any'],['zone',t('Zona UTC tetap (jam)','Fixed UTC offset (hours)'),-12,14,1]];
  function calculate(event){event.preventDefault();setResult(null);setError('');try{
    if(Object.values(fields).some(v=>!v.trim())) throw new Error(t('Isi seluruh kolom.','Fill in every field.'));
    setResult(rangkaianHilalKitab(Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,Number(value)]))));
  }catch(e){setError(e.message || t('Perhitungan tidak tersedia.','Calculation unavailable.'));}}
  const o=result?.observation, h=result?.horizon;
  return <details className="nurul-manual hilal-manual">
    <summary>{t('Rangkaian hilal tabel kitab (perkiraan terpisah)','Book-table crescent chain (separate estimate)')}</summary>
    <p>{t('Menghubungkan ijtimak, pemilihan hari, ghurub wasaty, gerak dan horizon tabel untuk lokasi yang sama. Ini tidak mengganti hisab utama dan bukan keputusan awal bulan.','Connects conjunction, day selection, mean sunset, motion and book-table horizon for one location. It does not replace the main calculation or decide the month.')}</p>
    {seed && <div className="book-seed-action"><button type="button" className="btn secondary" onClick={applySeed}>{t('Isi dari hasil Hisab di atas', 'Fill from Hisab result above')}</button><small>{t('Mengisi bulan yang berakhir sebelum bulan hasil Hisab, lokasi, elevasi dan zona waktu. Data tabel tetap dihitung ulang secara terpisah; periksa semua nilai sebelum menggunakan hasil.', 'Fills the ending month before the Hisab result, location, elevation and time zone. Book-table values are still calculated separately; check every value before using the result.')}</small></div>}
    <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{entries.map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" inputMode="decimal" min={min} max={max} step={step} value={fields[key]} onChange={e=>{setFields({...fields,[key]:e.target.value});setResult(null);setError('');}} /></label>)}</div><button className="btn secondary" type="submit">{t('Hitung rangkaian kitab','Calculate book chain')}</button></form>
    {error && <p className="nurul-manual-error" role="alert">{error}</p>}
    {result && <div className="nurul-manual-result" role="status"><strong>{t('Hasil perkiraan rangkaian kitab','Estimated book-chain result')}</strong><p>{t('Ijtimak UT≈UTC','Conjunction UT≈UTC')}: {o.conjunction.utc} · {t('tanggal tabel ijtimak','conjunction table day')}: {o.conjunctionDay}</p><p>{t('Pengamatan','Observation')}: {o.observationDate} · {t('tanggal tabel','table day')}: {o.observationDay} · {t('ghurub perkiraan','estimated sunset')}: {o.sunset.lmt.time} LMT</p><dl className="hilal-manual-results">{[[t('Tinggi Bulan hc','Lunar altitude hc'),h.hc,'°'],[t('Beda azimut z kitab','Book azimuth difference z'),h.z,'°'],[t('Tinggi terkoreksi hc′','Corrected altitude hc′'),h.hcPrime,'°'],[t('Elongasi geosentris Elo','Geocentric elongation Elo'),h.elongation,'°'],[t('Elo′ rumus kitab','Book-formula Elo′'),h.elongationBook,'°'],[t('Nurul Hilal tabel kitab','Book-table illumination'),h.illumination.percent,'%'],[t('Ghurub hitung ulang','Recomputed sunset'),h.sunsetLmtHours,t(' jam LMT',' LMT hours')]].map(([label,value,unit])=><div key={label}><dt>{label}</dt><dd>{value.toFixed(4)}{unit}</dd></div>)}</dl>{h.azimuthComparison.crossesSeam&&<p>{t('Azimut melintasi 0°: tanda z kitab tidak cukup untuk menyimpulkan arah fisik. Selisih terpendek diagnostik:','Azimuths straddle 0°: the book z sign alone does not establish physical direction. Diagnostic shortest difference:')} {h.azimuthComparison.shortest.toFixed(4)}°</p>}<small>{t('ET≈TT, ΔT Astronomy Engine dan UT≈UTC. Tabel ghurub tidak spesifik tahun; perkiraan hari dekat ijtimak ditolak. Ghurub horizon dihitung ulang dan dapat berbeda dari waktu yang menyusun gerak. Elo′ bukan pemisahan dua vektor toposentris modern. Periksa data dan rujukan sebelum digunakan.','ET≈TT, ΔT from Astronomy Engine and UT≈UTC. Sunset tables are not year-specific; close conjunction boundaries are rejected. Recomputed horizon sunset can differ from the time used for motion. Elo′ is not modern two-vector topocentric separation. Check data and references before use.')}</small></div>}
  </details>;
}
