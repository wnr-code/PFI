import React, {useState} from 'react';
import {titikJalurSentralKitab} from '../lib/adDurrulSolarPath.js';
import {SolarEclipseBookSize} from './SolarEclipseBookSize.jsx';
const keys=['d0','d1','W0','W1','utHours'];
export function SolarEclipseBookPath({t,peakValues,tableRow}) {
 const [values,setValues]=useState(()=>Object.fromEntries(keys.map(k=>[k,tableRow && k in tableRow?String(tableRow[k]):''])));
 const [result,setResult]=useState(null),[error,setError]=useState('');
 function calculate(e){e.preventDefault();setResult(null);setError('');try{
   if(keys.some(k=>!values[k].trim())) throw new Error(t('Isi semua elemen dan jam UT.','Enter all elements and UT hour.'));
   setResult(titikJalurSentralKitab({...Object.fromEntries(Object.entries(peakValues).map(([k,v])=>[k,Number(v)])),...Object.fromEntries(keys.map(k=>[k,Number(values[k])]))}));
 } catch(err){setError(err.message || t('Perhitungan tidak tersedia.','Calculation unavailable.'));}}
 const labels=[['d0','d0'],['d1','d1'],['W0','W0'],['W1','W1'],['utHours',t('Jam UT desimal relatif hari TD','Decimal UT hour relative to TD day')]];
 return <details className="hilal-motion"><summary>{t('Hitung titik sumbu sentral kitab','Calculate book central-axis point')}</summary>
 <p>{t('Hlm. 91–92: masukkan jam UT pada hari tanggal TD; gunakan jam negatif untuk hari sebelumnya atau lebih dari 24 untuk hari berikutnya. Elemen harus dari baris yang sama. Lembar ini menolak waktu lebih dari 4 jam dari TD sebagai batas keselamatan aplikasi, bukan aturan kitab.','Pages 91–92: enter UT hours on the TD date; use negative hours for the previous day or over 24 for the next. Elements must be from the same row. Times over 4 hours from TD are rejected as an application safety limit, not a rule from the book.')}</p>
 <p>{t('Ini menghitung titik sumbu geometris yang mungkin, bukan penentuan jenis gerhana, batas lintasan, kontak, atau keterlihatan lokasi. Jangan gunakan untuk mengamati Matahari; gunakan perlindungan mata yang sesuai dan sumber resmi.','This computes a possible geometric axis point, not eclipse classification, path boundaries, contacts or local visibility. Do not use it for solar observing; use appropriate eye protection and authoritative sources.')}</p>
 <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{labels.map(([key,label])=><label key={key}>{label}<input type="number" inputMode="decimal" step="any" value={values[key]} onChange={e=>{setValues({...values,[key]:e.target.value});setResult(null);setError('');}}/></label>)}</div><button type="submit" className="btn secondary">{t('Hitung titik sumbu kitab','Calculate book axis point')}</button></form>
 {error&&<p className="nurul-manual-error" role="alert">{error}</p>}
 {result&&<div className="nurul-manual-result" role="status"><strong>{t('Titik geometris sumbu kitab','Book geometric axis point')}</strong><dl className="hilal-manual-results">{[[t('Lintang','Latitude'),result.latitude,'°'],[t('Bujur','Longitude'),result.longitude,'°'],[t('Tinggi Matahari','Solar altitude'),result.altitude,'°'],[t('Azimut Matahari','Solar azimuth'),result.azimuth,'°'],['tmts',result.tm,t(' jam',' hours')]].map(([label,value,unit])=><div key={label}><dt>{label}</dt><dd>{value===null?'—':`${value.toFixed(5)}${unit}`}</dd></div>)}</dl><small>{t('Lintang utara dan bujur timur positif. Tinggi dan azimut geometris mengikuti rumus kitab tanpa refraksi; hasil perlu ditinjau dan tidak menentukan keterlihatan.','North latitude and east longitude are positive. Geometric altitude and azimuth follow the book without refraction; results require review and do not determine visibility.')}</small><SolarEclipseBookSize t={t} inputs={{...Object.fromEntries(Object.entries(peakValues).map(([k,v])=>[k,Number(v)])),...Object.fromEntries(keys.map(k=>[k,Number(values[k])]))}} tableRow={tableRow}/></div>}
 </details>;
}
