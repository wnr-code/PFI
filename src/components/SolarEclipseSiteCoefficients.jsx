import React,{useEffect,useState} from 'react';
import {koefisienLokasiKitab} from '../lib/adDurrulSiteCoefficients.js';
const keys=['elevation','lower','upper','p1Lower','p1Upper','p2Lower','p2Upper'];
export function SolarEclipseSiteCoefficients({t,latitude,onApply,onInvalidate}) {
 const [fields,setFields]=useState(()=>Object.fromEntries(keys.map(k=>[k,'']))),[result,setResult]=useState(null),[error,setError]=useState('');
 useEffect(()=>{setResult(null);setError('');},[latitude]);
 const entries=[['elevation',t('Elevasi koefisien (m)','Coefficient elevation (m)')],['lower',t('Lintang tabel bawah (° mutlak)','Lower table latitude (absolute °)')],['upper',t('Lintang tabel atas (° mutlak)','Upper table latitude (absolute °)')],['p1Lower',t('P1 tabel bawah (positif)','Lower table P1 (positive)')],['p1Upper',t('P1 tabel atas (positif)','Upper table P1 (positive)')],['p2Lower',t('P2 tabel bawah','Lower table P2')],['p2Upper',t('P2 tabel atas','Upper table P2')]];
 function calculate(){setResult(null);setError('');onInvalidate();try{
  if(String(latitude).trim()===''||keys.some(k=>!fields[k].trim()))throw new Error(t('Isi lintang lokasi dan seluruh data tabel.','Enter site latitude and all table data.'));
  const r=koefisienLokasiKitab({latitude:Number(latitude),...Object.fromEntries(keys.map(k=>[k,Number(fields[k])]))});setResult(r);onApply(r);
 }catch(e){setError(e.message||t('Tidak dapat menghitung koefisien.','Could not calculate coefficients.'));}}
 return <details className="hilal-motion"><summary>{t('Bantu interpolasi P′1 dan P′2 dari baris tabel','Interpolate P′1 and P′2 from table rows')}</summary>
 <p>{t('Masukkan lintang lokasi di formulir puncak dan dua baris derajat berurutan dari tabel Ardlu Iqlim Rukyah kitab. Masukkan P1 sebagai nilai positif; tanda selatan diberikan otomatis. Aplikasi menginterpolasi dan menambahkan koreksi elevasi hlm. 144–145. Nilai tabel tetap harus diperoleh dan diperiksa pengguna; tabel belum ditranskripsi.','Enter site latitude in the peak form and two consecutive degree rows from the book’s Ardlu Iqlim Rukyah table. Enter positive P1 values; southern sign is applied automatically. The app interpolates and adds the elevation correction on pp. 144–145. Users must obtain and check the table values; the table has not been transcribed.')}</p>
 <div className="nurul-manual-fields">{entries.map(([key,label])=><label key={key}>{label}<input type="number" inputMode="decimal" step={key==='lower'||key==='upper'?'1':'any'} value={fields[key]} onChange={e=>{onInvalidate();setFields({...fields,[key]:e.target.value});setResult(null);setError('');}}/></label>)}</div>
 <button type="button" className="btn secondary" onClick={calculate}>{t('Interpolasi dan isi koefisien','Interpolate and fill coefficients')}</button>
 {error&&<p className="nurul-manual-error" role="alert">{error}</p>}{result&&<p className="nurul-manual-result" role="status">P′1: {result.p1.toFixed(10)} · P′2: {result.p2.toFixed(10)} · {t('bobot interpolasi','interpolation weight')}: {result.fraction.toFixed(4)}</p>}
 </details>;
}
