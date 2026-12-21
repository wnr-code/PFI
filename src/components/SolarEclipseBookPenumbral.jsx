import React,{useState} from 'react';
import {penumbraGlobalKitab} from '../lib/adDurrulSolarPenumbral.js';
const keys=['d0','d1','W0','W1'];
export function SolarEclipseBookPenumbral({t,peakValues,tableRow}){
 const [fields,setFields]=useState(()=>Object.fromEntries(keys.map(k=>[k,tableRow?String(tableRow[k]):'']))),[result,setResult]=useState(null),[error,setError]=useState('');
 function calculate(e){e.preventDefault();setResult(null);setError('');try{
  if(keys.some(k=>!fields[k].trim())) throw new Error(t('Isi elemen penumbra dari baris yang sama.','Enter penumbral elements from the same row.'));
  setResult(penumbraGlobalKitab({...Object.fromEntries(Object.entries(peakValues).map(([k,v])=>[k,Number(v)])),...Object.fromEntries(keys.map(k=>[k,Number(fields[k])]))}));
 }catch(err){setError(err.message||t('Tidak dapat dihitung.','Calculation unavailable.'));}}
 const location=p=>`${p.latitude.toFixed(4)}°, ${p.longitude.toFixed(4)}°`;
 const time=p=>`${p.time} UT · ${t('hari relatif TD','day relative to TD')} ${p.dayOffset>=0?'+':''}${p.dayOffset}`;
 return <details className="hilal-motion"><summary>{t('Perkiraan awal dan akhir penumbra global kitab','Estimated book global penumbral start and end')}</summary>
 <p>{t('Rumus hlm. 85 dan 87–88 menghitung perkiraan global dengan unsur tabel yang sama, bukan kontak untuk lokasi Anda. UT dinyatakan dengan pergeseran hari dari tanggal TD; tanggal historis tidak dikonversi. Ini tidak memastikan jenis atau keterlihatan gerhana.','Formulas on pp. 85 and 87–88 estimate global contacts using elements from the same table row, not contacts at your location. UT uses a day offset from TD; historical dates are not converted. This does not establish type or visibility.')}</p>
 <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{keys.map(k=><label key={k}>{k} {t('penumbra','penumbral')}<input type="number" inputMode="decimal" step="any" value={fields[k]} onChange={e=>{setFields({...fields,[k]:e.target.value});setResult(null);setError('');}} /></label>)}</div><button className="btn secondary" type="submit">{t('Hitung penumbra global kitab','Calculate book global penumbra')}</button></form>
 {error&&<p className="nurul-manual-error" role="alert">{error}</p>}
 {result&&<div className="nurul-manual-result" role="status"><strong>{t('Perkiraan penumbra global','Estimated global penumbra')}</strong><dl className="hilal-manual-results">{[[t('Awal UT','Start UT'),time(result.start)],[t('Koordinat awal (lintang, bujur)','Start coordinates (latitude, longitude)'),location(result.start)],[t('Akhir UT','End UT'),time(result.end)],[t('Koordinat akhir (lintang, bujur)','End coordinates (latitude, longitude)'),location(result.end)]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><small>{t('Lintang utara dan bujur timur positif. Nilai bergantung unsur tabel dan ΔT; bukan data kontak lokal maupun panduan aman mengamati Matahari.','North latitude and east longitude are positive. Values depend on table elements and ΔT; they are not local contacts or safe solar observing guidance.')}</small></div>}
 </details>;
}
