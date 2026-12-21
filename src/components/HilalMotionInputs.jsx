import React, { useState } from 'react';
import { dataGerakKitab } from '../lib/adDurrulMotion.js';
import { GhurubKitab } from './GhurubKitab.jsx';
import { PilihPengamatanKitab } from './PilihPengamatanKitab.jsx';

export function HilalMotionInputs({ t, onApply, onInvalidate }) {
  const [values, setValues] = useState({year:'',month:'',day:'',time:'',longitude:''});
  const [trace, setTrace] = useState(null);
  const [error, setError] = useState('');
  const [sunsetDerived, setSunsetDerived] = useState(false);
  const [selectionDerived, setSelectionDerived] = useState(false);
  const [sourceSite, setSourceSite] = useState(null);
  const clearDerived = () => { if (sunsetDerived || selectionDerived) { if(trace) onInvalidate(); setValues(current => ({...current,...(selectionDerived ? {day:''} : {}),time:''})); setTrace(null); setSunsetDerived(false); setSelectionDerived(false); setSourceSite(null); } };
  const edit = (key, value) => {if (trace) onInvalidate();setSourceSite(null);setValues(current => ({...current,...(selectionDerived && ['year','month','longitude'].includes(key) ? {day:''} : {}),...((sunsetDerived || selectionDerived) && key !== 'time' ? {time:''} : {}),[key]:value}));setTrace(null);setError('');setSunsetDerived(false);if(key !== 'time')setSelectionDerived(false);};
  const calculate = () => {
    try {
      if (Object.values(values).some(value => !value.trim())) throw new Error('missing');
      const parts = values.time.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
      if (!parts) throw new Error('time');
      const output = dataGerakKitab({year:Number(values.year),month:Number(values.month),day:Number(values.day),hour:Number(parts[1]),minute:Number(parts[2]),second:Number(parts[3] || 0),longitude:Number(values.longitude)});
      setTrace(output);setError('');onApply(output.result, {...output,observationSite:sourceSite});
    } catch {
      setTrace(null);
      setError(t('Periksa tahun −180–1829 H, bulan 1–12, tanggal tabel 1–31, waktu LMT, dan bujur −180–180°.', 'Check year −180–1829 AH, month 1–12, table day 1–31, LMT and longitude −180–180°.'));
    }
  };
  return <section className="hilal-motion" aria-label={t('Data awal dari tabel gerak','Initial data from motion tables')}>
    <h3>{t('Isi data awal dari tabel gerak', 'Fill initial data from motion tables')}</h3>
    <p>{t('Masukkan tanggal tabel kitab untuk bulan yang dihitung, waktu rata-rata lokal (LMT) pengamatan dan bujur lokasi (timur positif). Tanggal tabel 27–30 harus diperiksa dengan hari ijtimak; 31 hanya untuk hari setelah tabel 30; ini bukan konversi otomatis tanggal Hijriah. Ghurub perkiraan dapat dihitung dengan tabel di bawah.', 'Enter the book-table date for the month being calculated, local mean time (LMT) of observation and longitude (east positive). Check table dates 27–30 against the conjunction weekday; 31 only continues the day after table day 30; this is not automatic Hijri date conversion. The table below can estimate sunset.')}</p>
    <div className="nurul-manual-fields">
      {[["year",t('Tahun tabel (H)','Table year (AH)'),'-180','1829'],["month",t('Bulan tabel (1–12)','Table month (1–12)'),'1','12'],["day",t('Tanggal tabel (1–31)','Table date (1–31)'),'1','31']].map(([key,label,min,max])=><label key={key}>{label}<input type="number" step="1" min={min} max={max} value={values[key]} onChange={e=>edit(key,e.target.value)}/></label>)}
      <label>{t('Waktu pengamatan LMT','Observation time LMT')}<input type="time" step="1" value={values.time} onChange={e=>edit('time',e.target.value)}/></label>
      <label>{t('Bujur lokasi (°)','Location longitude (°)')}<input type="number" inputMode="decimal" step="any" min="-180" max="180" value={values.longitude} onChange={e=>edit('longitude',e.target.value)}/></label>
    </div>
    <PilihPengamatanKitab t={t} motion={values} active={selectionDerived} onInvalidate={() => {if(selectionDerived)clearDerived();}} onApply={(output,site) => {if(trace) onInvalidate();setSourceSite(site);setValues(current => ({...current,day:String(output.observationDay),time:output.sunset.lmt.time}));setTrace(null);setSunsetDerived(false);setSelectionDerived(true);}} />
    <GhurubKitab t={t} motion={values} active={sunsetDerived} onInvalidate={clearDerived} onApply={(time,site) => {if(trace) onInvalidate();setSourceSite(site);setSelectionDerived(false);setValues(current => ({...current,time}));setTrace(null);setSunsetDerived(true);}} />
    <button type="button" className="btn secondary" onClick={calculate}>{t('Isi data awal kitab','Fill book initial data')}</button>
    {error && <p className="nurul-manual-error" role="alert">{error}</p>}
    {trace && <div className="hilal-motion-trace" role="status"><strong>{t('Data awal dihitung; nilai di bawah dapat diedit','Initial data calculated; fields below remain editable')}</strong><p>{t('Tahun majmu’ah','Major year')}: {trace.baseYear} · {t('mabsuthah','remainder')}: {trace.remainder} · alamah: {trace.result.alamah} · h: {trace.result.h} · p: {trace.result.p} · ST: {trace.result.ST.toFixed(4)}°</p><p>{t('Koreksi bujur Sampang − lokasi','Sampang longitude − location correction')}: {trace.longitudeSeconds >= 0 ? '+' : '−'}{Math.abs(trace.longitudeSeconds)} {t('detik waktu','seconds of time')} ({t('dibulatkan ke detik','rounded to seconds')}).</p><small>{t('Sumber tabel hlm. 237–245. Periksa hari, tanggal tabel dan waktu LMT sebelum menggunakan hasil.', 'Source tables pp. 237–245. Check weekday, table date and LMT before using the results.')}</small></div>}
  </section>;
}
