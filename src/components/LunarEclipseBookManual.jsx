import { bookDeltaTForDateTD } from '../lib/adDurrulDeltaT.js';
import React, {useState} from 'react';
import {puncakGerhanaBulanKitab} from '../lib/adDurrulLunarPeak.js';
import {LunarEclipseBookContacts} from './LunarEclipseBookContacts.jsx';
import table from '../lib/data/ad-durrul-lunar-eclipses.json' with {type:'json'};

// Printed values cause unusually large time corrections; retain but do not auto-use.
const flaggedDates = new Set(['0624-01-11','0624-07-06']);

const fields=[['x0','x0'],['y0','y0'],['x1','x1'],['y1','y1'],['L10','L10'],['L11','L11'],['L20','L20'],['L21','L21'],['Sc0','Sc0'],['Sc1','Sc1'],['TD','TD (jam ET / ET hours)'],['deltaT','ΔT (detik / seconds)']];
const empty=()=>Object.fromEntries(fields.map(([key])=>[key,'']));
export function LunarEclipseBookManual({t, expanded = false}) {
  const [values,setValues]=useState(empty), [result,setResult]=useState(null), [error,setError]=useState('');
  const [tableYear,setTableYear]=useState(''), [tableDate,setTableDate]=useState('');
  const choices=table.items.filter(row=>tableYear && Number(row.dateTD.slice(0,4))===Number(tableYear));
  const selected=table.items.find(row=>row.dateTD===tableDate);
  const utDate=result && selected && Number(selected.dateTD.slice(0,4))>=2009 ? new Date(Date.parse(`${selected.dateTD}T00:00:00Z`)+result.dayOffset*86400000).toISOString().slice(0,10) : null;
  function selectRow(date) {
    const row=table.items.find(item=>item.dateTD===date && !flaggedDates.has(date));
    setTableDate(row ? date : ''); setResult(null);setError('');
    setValues(row ? Object.fromEntries(fields.map(([key])=>[key,key==='deltaT'?'':String(row[key])])) : empty());
  }
  const labels={none:t('Tidak terjadi gerhana menurut batas kitab','No eclipse under book criteria'),penumbral:t('Penumbra','Penumbral'),partial:t('Sebagian','Partial'),total:t('Total','Total')};
  function calculate(event) {
    event.preventDefault();
    try {
      if(fields.some(([key])=>!values[key].trim())) throw new Error('missing');
      setResult(puncakGerhanaBulanKitab(Object.fromEntries(fields.map(([key])=>[key,Number(values[key])])))); setError('');
    } catch(e) {setResult(null);setError(e.message==='missing'?t('Isi semua elemen dan ΔT.','Enter all elements and ΔT.'):e.message);}
  }
  return <details open={expanded || undefined} className="nurul-manual lunar-eclipse-manual">
    <summary>{t('Lembar puncak dan magnitudo gerhana Bulan kitab (manual)','Book lunar eclipse peak and magnitudes (manual)')}</summary>
    <p>{t('Langkah hlm. 203: masukkan x, y, L1, L2 dan Sc dari satu baris tabel gerhana Bulan, TD dalam jam ET dan ΔT dalam detik. Elemen harus memakai satuan tabel yang sama dan laju per jam. Pilih baris tabel atau isi manual; ΔT dapat diisi manual atau, untuk baris modern, dari rumus perkiraan kitab melalui tombol.', 'Page 203: enter x, y, L1, L2 and Sc from one lunar eclipse table row, TD in ET hours and ΔT in seconds. Elements must use consistent table units and rates per hour. Select a table row or enter manually; Enter ΔT manually or, for modern rows, explicitly fill a book-formula estimate.')}</p>
    <p>{t('Tabel tersedia 621–632 dan 2009–2368, tidak untuk tahun di antaranya. Tanggal historis dipertahankan sesuai cetakan tanpa asumsi kalender, sehingga hanya pergeseran hari UT yang ditampilkan. Dua baris 624 ditandai tidak dapat dipilih karena koreksi waktunya tidak lazim dan perlu ditelaah. Kode N/P/T adalah kode tercetak, bukan jaminan keterlihatan.', 'The table covers 621–632 and 2009–2368 only. Historical dates are preserved as printed without assuming a calendar, so only the relative UT day is shown. Two rows in 624 cannot be selected due to unusual time corrections pending review. N/P/T are printed labels, not guarantees of visibility.')}</p>
    <div className="nurul-manual-fields"><label>{t('Tahun Masehi pada tabel Bulan','Printed lunar table year')}<input type="number" min="621" max="2368" step="1" value={tableYear} onChange={e=>{setTableYear(e.target.value);setTableDate('');setValues(empty());setResult(null);setError('');}} /></label><label>{t('Baris elemen Bulan kitab','Book lunar element row')}<select value={tableDate} onChange={e=>selectRow(e.target.value)}><option value="">{t('Pilih tanggal TD','Select TD date')}</option>{choices.map(row=><option key={row.dateTD} value={row.dateTD} disabled={flaggedDates.has(row.dateTD)}>{row.dateTD} · TD {row.TD} · {row.kind} · hlm. {row.printedPage}{flaggedDates.has(row.dateTD) ? ` · ${t('perlu telaah','needs review')}` : ''}</option>)}</select></label></div>
    {tableYear !== '' && choices.length===0 && <p role="status">{t('Tidak ada baris Bulan untuk tahun itu dalam tabel ini.','No lunar table rows are available for that year.')}</p>}
    <p>{t('Bagian puncak ini adalah model global kitab. Lembar lanjutan menghitung perkiraan kontak dan posisi Bulan, bukan keterlihatan di lokasi. Jenis tepat pada batas magnitudo nol tidak ditentukan sumber dan ditampilkan sebagai belum ditetapkan. Di dekat batas, pembulatan elemen dan ketidakpastian data dapat mengubah jenis.', 'This peak section is a global book model. The follow-on worksheet estimates contacts and lunar position, not local visibility. Exact zero magnitude boundaries are not specified by the source and are left unclassified. Near boundaries, rounded elements and data uncertainty may change the classification.')}</p>
    {selected && selected.dateTD >= '1582-10-15' && <div className="book-delta-helper"><button type="button" className="btn secondary" onClick={() => { try { const approximation = bookDeltaTForDateTD(selected.dateTD); setValues(current => ({...current, deltaT: approximation.seconds.toFixed(2)})); setResult(null); setError(''); } catch(error) {setError(error.message);} }}>{t('Isi perkiraan ΔT dari rumus kitab', 'Fill approximate ΔT from book formula')}</button><small>{t('Perkiraan rumus hlm. 14–15, bukan ΔT terukur. Periksa tanggal, sumber, dan nilai sebelum menghitung; boleh diubah manual.', 'Formula estimate pp. 14–15, not observed ΔT. Review date, source and value before calculating; you may edit it manually.')}</small></div>}
    <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{fields.map(([key,label])=><label key={key}>{label}<input type="number" inputMode="decimal" step="any" value={values[key]} onChange={e=>{setValues({...values,[key]:e.target.value});if(key!=='deltaT')setTableDate('');setResult(null);setError('');}} /></label>)}</div><button className="btn secondary" type="submit">{t('Hitung puncak gerhana Bulan kitab','Calculate book lunar peak')}</button></form>
    {error && <p role="alert" className="nurul-manual-error">{error}</p>}
    {result && <div className="nurul-manual-result" role="status"><strong>{t('Hasil global kitab','Book global result')}</strong><dl className="hilal-manual-results">{[
      ['T',`${result.T.toFixed(8)} ${t('jam','hours')}`],['T0 UT',`${utDate ? utDate + ' · ' : ''}${result.time} · ${t('hari relatif TD','day relative to TD')} ${result.dayOffset>=0?'+':''}${result.dayOffset}`],['L1',result.L1.toFixed(6)],['L2',result.L2.toFixed(6)],['Sc',result.Sc.toFixed(6)],['m',result.m.toFixed(6)],['Mag P',result.magnitudeP.toFixed(8)],['Mag U',result.magnitudeU.toFixed(8)],[t('Jenis menurut kitab','Book type'),result.kind ? labels[result.kind] : t('Batas belum ditetapkan','Boundary not specified')],
    ].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><LunarEclipseBookContacts t={t} peakValues={values} tableRow={selected}/></div>}
  </details>;
}
