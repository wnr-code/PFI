import React, {useState} from 'react';
import {kontakGerhanaBulanKitab} from '../lib/adDurrulLunarContacts.js';

const keys=['L30','L31','M0','M1','dm0','dm1','latitude','longitude'];
export function LunarEclipseBookContacts({t,peakValues,tableRow}) {
  const [values,setValues]=useState(()=>Object.fromEntries(keys.map(key=>[key,tableRow && key in tableRow ? String(tableRow[key]) : ''])));
  const [result,setResult]=useState(null),[error,setError]=useState('');
  function calculate(event){event.preventDefault();setResult(null);setError('');try{
    if(keys.some(key=>!values[key].trim())) throw new Error(t('Isi semua elemen tambahan dan koordinat.','Enter all additional elements and coordinates.'));
    setResult(kontakGerhanaBulanKitab({...Object.fromEntries(Object.entries(peakValues).map(([k,v])=>[k,Number(v)])),...Object.fromEntries(keys.map(key=>[key,Number(values[key])]))}));
  }catch(e){setError(e.message || t('Perhitungan tidak tersedia.','Calculation unavailable.'));}}
  const entries=[['L30','L30'],['L31','L31'],['M0','M0'],['M1','M1'],['dm0','dm0'],['dm1','dm1'],['latitude',t('Lintang lokasi gerhana (°)','Eclipse site latitude (°)')],['longitude',t('Bujur lokasi gerhana (°)','Eclipse site longitude (°)')]];
  const names={penumbra:t('Penumbra','Penumbral'),umbra:t('Umbra','Umbral'),total:t('Total','Total')};
  const row=(name,c)=><tr key={name}><th scope="row">{name}</th><td>{c.time} · {c.dayOffset>=0?'+':''}{c.dayOffset}</td><td>{c.altitude.toFixed(3)}°</td><td>{c.azimuth===null?'—':`${c.azimuth.toFixed(3)}°`}</td></tr>;
  return <details className="hilal-motion"><summary>{t('Lanjutkan ke kontak dan posisi Bulan kitab','Continue to book lunar contacts and position')}</summary>
    <p>{t('Rumus hlm. 204–205 memakai elemen dari baris yang sama dan satu lokasi. Waktu UT ditampilkan dengan pergeseran hari relatif tanggal TD, termasuk untuk data historis; tanggal historis tidak dikonversi. Tinggi geometris bukan jaminan keterlihatan.','Pages 204–205 use elements from the same row and one site. UT times have day offsets relative to TD, including historical data; historical dates are not converted. Geometric altitude does not guarantee visibility.')}</p>
    <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{entries.map(([key,label])=><label key={key}>{label}<input type="number" inputMode="decimal" step="any" value={values[key]} onChange={e=>{setValues({...values,[key]:e.target.value});setResult(null);setError('');}} /></label>)}</div><button type="submit" className="btn secondary">{t('Hitung kontak Bulan kitab','Calculate book lunar contacts')}</button></form>
    {error&&<p role="alert" className="nurul-manual-error">{error}</p>}
    {result&&<div className="nurul-manual-result" role="status"><strong>{t('Fase global dan posisi lokasi','Global phases and site position')}</strong><p>{t('Hari relatif terhadap tanggal TD; tinggi dan azimut tanpa koreksi atmosfer. Fase yang tidak dihitung atau tepat batas tidak ditampilkan.','Day relative to TD date; altitude and azimuth exclude atmospheric corrections. Phases not calculated or exactly on a boundary are omitted.')}</p><div style={{overflowX:'auto'}}><table><thead><tr><th>{t('Fase','Phase')}</th><th>UT · Δ{t('hari','day')}</th><th>{t('Tinggi','Altitude')}</th><th>{t('Azimut','Azimuth')}</th></tr></thead><tbody>
    {['penumbra','umbra','total'].map(key=>result.groups[key] && row(`${t('Awal','Start')} ${names[key]}`,result.groups[key].start))}{row(t('Tengah','Maximum'),result.midpoint)}{['total','umbra','penumbra'].map(key=>result.groups[key] && row(`${t('Akhir','End')} ${names[key]}`,result.groups[key].end))}
    </tbody></table></div><small>{t('Kontak adalah perkiraan rumus kitab dengan unsur linear dan simetris terhadap tengah; bukan validasi pengamatan atau penentu keterlihatan lokal. ΔT dan elemen harus diperiksa.','Contacts are book-formula estimates with linear elements and symmetry about maximum; they are not observational validation or a determination of local visibility. Check ΔT and elements.')}</small></div>}
  </details>;
}
