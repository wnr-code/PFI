import React, { useEffect, useState } from 'react';
import { ghurubWasatyKitab } from '../lib/adDurrulSunset.js';

export function GhurubKitab({ t, motion, active, onApply, onInvalidate }) {
  const [input,setInput] = useState({solarMonth:'',solarDay:'',latitude:'',elevation:'',zone:''});
  const [result,setResult] = useState(null);
  const [error,setError] = useState('');
  useEffect(() => {setResult(null);setError('');},[motion.year,motion.month,motion.day,motion.longitude]);
  useEffect(() => {if(!active)setResult(null);},[active]);
  const edit = (key,value) => { if(result) onInvalidate();setInput(current=>({...current,[key]:value}));setResult(null);setError(''); };
  const calculate = () => {
    try {
      if ([motion.year,motion.month,motion.day,motion.longitude,...Object.values(input)].some(v=>!v.trim())) throw new Error('missing');
      const output=ghurubWasatyKitab(Object.fromEntries(Object.entries({...motion,...input}).map(([k,v])=>[k,Number(v)])));
      if(output.lmt.dayOffset!==0) throw new Error('LMT day change');
      setResult(output);setError('');onApply(output.lmt.time,{latitude:Number(input.latitude),elevation:Number(input.elevation)});
    } catch {
      setResult(null);
      setError(t('Periksa tanggal, lokasi, zona waktu dan elevasi. Ghurub mungkin tidak terjadi pada parameter ini atau berada di luar hari LMT.', 'Check dates, location, time zone and elevation. Sunset may not occur for these parameters or may lie outside the LMT day.'));
    }
  };
  return <details className="ghurub-kit">
    <summary>{t('Hitung perkiraan ghurub LMT dari tabel kitab','Calculate approximate LMT sunset from book tables')}</summary>
    <p>{t('Isi dahulu tahun, bulan, tanggal tabel Hijriah dan bujur di atas. Masukkan tanggal Masehi pengamatan sebagai bulan dan tanggal tabel Matahari; tabel ini tidak spesifik tahun. Lintang utara positif, selatan negatif.', 'First enter the Hijri table year, month, day and longitude above. Enter the observation Gregorian month and day for the fixed solar table, which is not year-specific. North latitude is positive, south negative.')}</p>
    <div className="nurul-manual-fields">
      {[["solarMonth",t('Bulan Masehi tabel (1–12)','Solar table month (1–12)'),'1','12','1'],["solarDay",t('Tanggal Masehi tabel','Solar table day'),'1','31','1'],["latitude",t('Lintang lokasi (°)','Location latitude (°)'),'-90','90','any'],["elevation",t('Elevasi ghurub (m)','Sunset elevation (m)'),'0','9000','any'],["zone",t('Zona waktu ghurub UTC','Sunset UTC offset'),'-12','14','1']].map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" inputMode="decimal" min={min} max={max} step={step} value={input[key]} onChange={e=>edit(key,e.target.value)}/></label>)}
    </div>
    <button type="button" className="btn secondary" onClick={calculate}>{t('Hitung dan isi ghurub LMT','Calculate and fill LMT sunset')}</button>
    {error && <p role="alert" className="nurul-manual-error">{error}</p>}
    {result && <div className="ghurub-result" role="status"><strong>{t('Ghurub LMT','LMT sunset')}: {result.lmt.time}</strong><p>{t('Waktu daerah','Zone time')}: {result.zoneTime.time} UTC{Number(input.zone)>=0?'+':''}{input.zone}{result.zoneTime.dayOffset !== 0 && ` (${result.zoneTime.dayOffset > 0 ? '+' : ''}${result.zoneTime.dayOffset} ${t('hari','day')})`}</p><p>m: {result.m.toFixed(4)}° · δ: {result.declination.toFixed(6)}° · e: {result.equationSeconds.toFixed(2)} {t('detik waktu','seconds of time')} · dip: {result.dip.toFixed(6)}° · h: {result.solarAltitude.toFixed(6)}° · GM: {result.hourAngle.toFixed(6)}°.</p><small>{t('Rumus hlm. 21, tabel hlm. 235–236. Ini perkiraan tabel tetap dan bukan sunset hasil ephemeris otomatis.', 'Formula p. 21, table pp. 235–236. This is a fixed-table approximation, not automatic ephemeris sunset.')}</small></div>}
  </details>;
}
