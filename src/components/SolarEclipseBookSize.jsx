import React, {useState} from 'react';
import {ukuranJalurSentralKitab} from '../lib/adDurrulSolarPath.js';
import {SolarEclipseBookBoundaries} from './SolarEclipseBookBoundaries.jsx';

export function SolarEclipseBookSize({t,inputs,tableRow}) {
 const [fields,setFields]=useState(()=>({Z0:tableRow?String(tableRow.Z0):'',Z1:tableRow?String(tableRow.Z1):''}));
 const [result,setResult]=useState(null),[error,setError]=useState('');
 function calculate(event){event.preventDefault();setError('');setResult(null);try{
  if(Object.values(fields).some(v=>!v.trim())) throw new Error(t('Isi Z0 dan Z1 dari baris yang sama.','Enter Z0 and Z1 from the same row.'));
  setResult(ukuranJalurSentralKitab({...inputs,Z0:Number(fields.Z0),Z1:Number(fields.Z1)}));
 }catch(e){setError(e.message||t('Ukuran tidak tersedia.','Size unavailable.'));}}
 return <details className="hilal-motion"><summary>{t('Perkiraan ukuran pada titik sumbu kitab','Estimated size at the book axis point')}</summary>
 <p>{t('Hlm. 92: memakai elemen dan jam dari titik di atas serta Z0 dan Z1 dari baris yang sama. Hasil merupakan pendekatan geometri sumbu, bukan kontak atau prediksi terlihat dari lokasi tertentu.','Page 92: uses the elements and time from the point above plus Z0 and Z1 from the same row. Results are geometric axis estimates, not contacts or visibility at a particular location.')}</p>
 <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{['Z0','Z1'].map(k=><label key={k}>{k}<input type="number" inputMode="decimal" step="any" value={fields[k]} onChange={e=>{setFields({...fields,[k]:e.target.value});setResult(null);setError('');}}/></label>)}</div><button type="submit" className="btn secondary">{t('Hitung ukuran sumbu kitab','Calculate book axis size')}</button></form>
 {error&&<p role="alert" className="nurul-manual-error">{error}</p>}
 {result&&<div className="nurul-manual-result" role="status"><strong>{t('Ukuran perkiraan pada sumbu','Estimated axis size')}</strong><dl className="hilal-manual-results">{[[t('Durasi sentral rumus kitab','Book central duration'),(result.durationHours*60).toFixed(4),t(' menit',' minutes')],[t('Lebar sentral rumus kitab','Book central width'),result.widthKm.toFixed(3),' km'],[t('Magnitudo rumus kitab','Book magnitude'),result.magnitude.toFixed(5),'']].map(([label,value,unit])=><div key={label}><dt>{label}</dt><dd>{value}{unit}</dd></div>)}</dl><small>{t('Dekat batas dan perubahan jenis, angka sangat sensitif terhadap pembulatan serta ΔT. Ini bukan klasifikasi maupun arahan mengamati Matahari; gunakan perlindungan mata yang sesuai.','Near boundaries and type changes, values are sensitive to rounding and ΔT. This is neither a classification nor solar observing advice; use suitable eye protection.')}</small><SolarEclipseBookBoundaries t={t} inputs={{...inputs,Z0:Number(fields.Z0),Z1:Number(fields.Z1)}}/></div>}
 </details>;
}
