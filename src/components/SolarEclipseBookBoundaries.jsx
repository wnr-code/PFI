import React, {useState} from 'react';
import {batasJalurSentralKitab} from '../lib/adDurrulSolarPath.js';

export function SolarEclipseBookBoundaries({t,inputs}) {
 const [result,setResult]=useState(null),[error,setError]=useState('');
 function calculate(){try{setResult(batasJalurSentralKitab(inputs));setError('');}catch(e){setResult(null);setError(e.message||t('Batas tidak tersedia.','Boundary unavailable.'));}}
 const text=point=>point?`${point.latitude.toFixed(5)}°, ${point.longitude.toFixed(5)}°`:t('Tidak tersedia / tidak memotong','Unavailable / no intersection');
 return <details className="hilal-motion"><summary>{t('Batas jalur pada jam ini','Path boundaries at this time')}</summary>
 <p>{t('Rumus kitab hlm. 92–94 memperkirakan batas utara dan selatan pada satu jam yang dipilih, bukan seluruh lintasan. Lintang utara dan bujur timur bernilai positif. Titik yang tidak memotong permukaan atau tepat batas tidak ditampilkan.','Book formulas pp. 92–94 estimate northern and southern boundaries at one selected hour, not the whole path. North latitude and east longitude are positive. Points with no surface intersection or exactly on a boundary are omitted.')}</p>
 <button className="btn secondary" type="button" onClick={calculate}>{t('Hitung batas pada jam ini','Calculate boundaries at this time')}</button>
 {error&&<p className="nurul-manual-error" role="alert">{error}</p>}
 {result&&<div className="nurul-manual-result" role="status"><strong>{t('Koordinat perkiraan batas','Estimated boundary coordinates')}</strong><dl className="hilal-manual-results">{[[t('Sentral utara','Central north'),result.central.north],[t('Sentral selatan','Central south'),result.central.south],[t('Penumbra utara','Penumbral north'),result.penumbra.north],[t('Penumbra selatan','Penumbral south'),result.penumbra.south]].map(([label,point])=><div key={label}><dt>{label}</dt><dd>{text(point)}</dd></div>)}</dl><small>{t('Bukan penetapan jenis, kontak, atau visibilitas setempat; jangan digunakan sendiri untuk pengamatan Matahari.','Not a determination of eclipse type, contacts, or local visibility; do not use alone for solar observing.')}</small></div>}
 </details>;
}
