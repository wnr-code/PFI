import React, { useEffect, useState } from 'react';
import { pilihPengamatanKitab } from '../lib/adDurrulObservation.js';

export function PilihPengamatanKitab({t,motion,active,onApply,onInvalidate}) {
  const [input,setInput]=useState({latitude:'',elevation:'',zone:''});
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{setResult(null);setError('');},[motion.year,motion.month,motion.longitude]);
  useEffect(()=>{if(!active)setResult(null);},[active]);
  useEffect(()=>{if(result && (motion.day !== String(result.observationDay) || motion.time !== result.sunset.lmt.time)) setResult(null);},[motion.day,motion.time,result]);
  const edit=(key,value)=>{onInvalidate();setInput(current=>({...current,[key]:value}));setResult(null);setError('');};
  const calculate=()=>{
    try{
      if([motion.year,motion.month,motion.longitude,...Object.values(input)].some(v=>!v.trim())) throw new Error('Lengkapi tahun dan bulan yang berakhir, lokasi, elevasi serta zona waktu.');
      const output=pilihPengamatanKitab({year:Number(motion.year),month:Number(motion.month),longitude:Number(motion.longitude),latitude:Number(input.latitude),elevation:Number(input.elevation),zone:Number(input.zone)});
      setResult(output);setError('');onApply(output,{latitude:Number(input.latitude),elevation:Number(input.elevation)});
    } catch(e){setResult(null);setError(e.message || t('Pemilihan tanggal tidak berhasil.','Could not select an observation date.'));}
  };
  return <details className="ghurub-kit book-observation">
    <summary>{t('Pilih perkiraan waktu pengamatan dari ijtimak kitab','Select an estimated observation time from the book conjunction')}</summary>
    <p>{t('Masukkan tahun dan bulan Hijriah yang berakhir serta bujur pada formulir di atas. Pilihan ini membandingkan ijtimak tabel dengan ghurub perkiraan tabel tetap; bukan penetapan awal bulan dan bukan jaminan hilal terlihat.', 'Enter the ending Hijri year and month and longitude in the form above. This compares the book-table conjunction with fixed-table approximate sunset; it is not an official month declaration or a guarantee of visibility.')}</p>
    <div className="nurul-manual-fields">{[['latitude',t('Lintang pengamatan (°)','Observation latitude (°)'),'-90','90','any'],['elevation',t('Elevasi pengamatan (m)','Observation elevation (m)'),'0','9000','any'],['zone',t('Zona pengamatan UTC','Observation UTC offset'),'-12','14','1']].map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" inputMode="decimal" value={input[key]} min={min} max={max} step={step} onChange={e=>edit(key,e.target.value)}/></label>)}</div>
    <button type="button" className="btn secondary" onClick={calculate}>{t('Pilih dan isi waktu kitab','Select and fill book time')}</button>
    {error&&<p className="nurul-manual-error" role="alert">{error}</p>}
    {result&&<div className="ghurub-result" role="status"><strong>{t('Perkiraan pengamatan','Estimated observation')}: {result.observationDate}</strong><p>{t('Tanggal tabel ijtimak','Conjunction table day')}: {result.conjunctionDay} · {t('tanggal tabel pengamatan','observation table day')}: {result.observationDay} · LMT: {result.sunset.lmt.time}</p><p>{t('Ijtimak UT≈UTC','Conjunction UT≈UTC')}: {result.conjunction.utc} · {t('ghurub perkiraan UT≈UTC','estimated sunset UT≈UTC')}: {result.sunsetUtc}</p><small>{t('ET didekati TT, ΔT dari Astronomy Engine; tabel ghurub tidak spesifik tahun. Kasus selisih kurang dari 10 menit ditolak, tetapi batas itu bukan jaminan akurasi.', 'ET is approximated as TT; ΔT from Astronomy Engine; sunset table is not year-specific. Differences under 10 minutes are rejected, but this limit is not an accuracy guarantee.')}</small></div>}
  </details>;
}
