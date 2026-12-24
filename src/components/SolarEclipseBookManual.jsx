import { bookDeltaTForDateTD } from '../lib/adDurrulDeltaT.js';
import React, { useState } from 'react';
import { puncakGerhanaMatahariKitab } from '../lib/adDurrulSolarPeak.js';
import { SolarEclipseBookPath } from './SolarEclipseBookPath.jsx';
import { SolarEclipseBookPenumbral } from './SolarEclipseBookPenumbral.jsx';
import { SolarEclipseBookContacts } from './SolarEclipseBookContacts.jsx';
import { SolarEclipseBookLocal } from './SolarEclipseBookLocal.jsx';
import table from '../lib/data/ad-durrul-solar-eclipses.json' with {type:'json'};
import historical from '../lib/data/ad-durrul-solar-eclipses-historical.json' with {type:'json'};

const rows = [...historical.items, ...table.items];

const fields = [
  ['A0','A0'], ['B0','B0'], ['A1','A1'], ['B1','B1'],
  ['R0','R0'], ['R1','R1'], ['S0','S0'], ['S1','S1'],
  ['TD','TD (jam ET / ET hours)'], ['deltaT','ΔT (detik / seconds)'],
];
const empty = () => Object.fromEntries(fields.map(([key])=>[key,'']));
export function SolarEclipseBookManual({t, expanded = false}) {
  const [values,setValues]=useState(empty);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [tableYear,setTableYear]=useState('');
  const [tableDate,setTableDate]=useState('');
  const choices=rows.filter(item => tableYear && Number(item.dateTD.slice(0,4))===Number(tableYear));
  const selected=rows.find(item => item.dateTD===tableDate);
  const utDate = result && selected && selected.printedPage>=260 ? new Date(Date.parse(`${selected.dateTD}T00:00:00Z`) + result.dayOffset*86400000).toISOString().slice(0,10) : null;
  function selectRow(date) {
    const row=rows.find(item=>item.dateTD===date); setTableDate(row ? date : ''); setResult(null); setError('');
    if (row) setValues(Object.fromEntries(fields.map(([key])=>[key,key==='deltaT'?'':String(row[key])])));
  }
  function calculate(event) {
    event.preventDefault();
    try {
      if (fields.some(([key])=>!values[key].trim())) throw new Error('missing');
      setResult(puncakGerhanaMatahariKitab(Object.fromEntries(fields.map(([key])=>[key,Number(values[key])]))));
      setError('');
    } catch(e) {setResult(null);setError(e.message==='missing'?t('Isi semua elemen tabel dan ΔT.','Enter all table elements and ΔT.'):e.message);}
  }
  return <details open={expanded || undefined} className="nurul-manual solar-eclipse-manual">
    <summary>{t('Lembar puncak gerhana Matahari global kitab (elemen manual)', 'Book global solar eclipse peak worksheet (manual elements)')}</summary>
    <p>{t('Masukkan elemen A, B, R, S dan TD dari satu baris tabel gerhana kitab (hlm. 257 dst.), serta ΔT untuk peristiwa yang sama. A/R/S dalam satuan tabel; A1/B1/R1/S1 per jam. TD adalah jam ET desimal, ΔT dalam detik. Tanggal UT mengikuti tanggal TD dengan koreksi hari yang ditampilkan.', 'Enter A, B, R, S and TD from one book eclipse table row (pp. 257 onward), plus ΔT for the same event. A/R/S use table units; A1/B1/R1/S1 are per hour. TD is decimal ET hours and ΔT is seconds. Apply the displayed day offset to the TD date for UT.')}</p>
    <p>{t('Tabel tersedia untuk 621–640 dan 1981–2562 saja. Untuk baris historis, kalender tanggal cetak belum dipastikan: hasil menampilkan pergeseran hari, bukan tanggal UT. ΔT dikosongkan saat memilih baris; untuk tanggal modern dapat diisi dari rumus perkiraan kitab atas pilihan pengguna atau diisi manual.', 'Table rows are available only for 621–640 and 1981–2562. The calendar convention of historical printed dates is unverified, so results show a day offset rather than a UT date. ΔT is cleared when selecting a row; for modern dates you may explicitly fill a book-formula estimate or enter it manually.')}</p>
    <div className="nurul-manual-fields"><label>{t('Tahun Masehi pada tabel', 'Printed table year')}<input type="number" min="621" max="2562" step="1" value={tableYear} onChange={e=>{setTableYear(e.target.value);setTableDate('');setValues(empty());setResult(null);setError('');}} /></label><label>{t('Baris elemen kitab', 'Book element row')}<select value={tableDate} onChange={e=>selectRow(e.target.value)}><option value="">{t('Pilih tanggal TD','Select TD date')}</option>{choices.map(row=><option key={row.dateTD} value={row.dateTD}>{row.dateTD} · TD {row.TD} · {row.kind} · hlm. {row.printedPage}</option>)}</select></label></div>
    {/^\d{4}$/.test(tableYear) && choices.length === 0 && <p role="status">{t('Tidak ada baris yang tersedia untuk tahun itu dalam tabel ini.', 'No table rows are available for that year.')}</p>}
    <p>{t('Kode t/r/p/rt adalah kode jenis yang tercetak pada tabel, bukan klasifikasi hasil perhitungan atau jaminan keterlihatan.', 'The t/r/p/rt codes are printed table labels, not a calculated classification or a visibility guarantee.')}</p>
    <p>{t('Bagian ini menghitung langkah puncak global hlm. 84; lembar lanjutan menghitung satu titik sumbu geometris. Pemilihan tabel tidak memastikan gerhana terjadi, jenisnya, waktu kontak, atau keterlihatan di lokasi Anda.', 'This section computes the global peak step on p. 84; the follow-on worksheet computes one geometric axis point. Selecting a row does not establish an eclipse, its type, contacts, or visibility at your location.')}</p>
    {selected && selected.dateTD >= '1582-10-15' && <div className="book-delta-helper"><button type="button" className="btn secondary" onClick={() => { try { const approximation = bookDeltaTForDateTD(selected.dateTD); setValues(current => ({...current, deltaT: approximation.seconds.toFixed(2)})); setResult(null); setError(''); } catch(error) {setError(error.message);} }}>{t('Isi perkiraan ΔT dari rumus kitab', 'Fill approximate ΔT from book formula')}</button><small>{t('Perkiraan rumus hlm. 14–15, bukan ΔT terukur. Periksa tanggal, sumber, dan nilai sebelum menghitung; boleh diubah manual.', 'Formula estimate pp. 14–15, not observed ΔT. Review date, source and value before calculating; you may edit it manually.')}</small></div>}
    <form onSubmit={calculate} noValidate><div className="nurul-manual-fields">{fields.map(([key,label])=><label key={key}>{label}<input type="number" inputMode="decimal" step="any" value={values[key]} onChange={e=>{setValues({...values,[key]:e.target.value});if(key!=='deltaT')setTableDate('');setResult(null);setError('');}} /></label>)}</div><button className="btn secondary" type="submit">{t('Hitung puncak global kitab','Calculate book global peak')}</button></form>
    {error && <p role="alert" className="nurul-manual-error">{error}</p>}
    {result && <div className="nurul-manual-result" role="status"><strong>{t('Hasil langkah puncak global','Global peak step result')}</strong><dl className="hilal-manual-results">{[
      ['M',result.M===null?'—':`${result.M.toFixed(6)}°`],['m',result.m.toFixed(8)],['N',`${result.N.toFixed(6)}°`],['n',result.n.toFixed(8)],['tm',`${result.tm.toFixed(8)} ${t('jam','hours')}`],['SWK UT',`${utDate ? utDate + ' · ' : ''}${result.time} · ${t('hari relatif TD','day relative to TD')} ${result.dayOffset>=0?'+':''}${result.dayOffset}`],['R',result.R.toFixed(8)],['S',result.S.toFixed(8)],
    ].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><small>{t('Jangan gunakan sendiri untuk mengamati Matahari; gunakan sumber resmi dan perlindungan mata yang sesuai.', 'Do not use this alone for solar observing; consult authoritative sources and use appropriate eye protection.')}</small><SolarEclipseBookPenumbral t={t} peakValues={values} tableRow={selected}/><SolarEclipseBookContacts t={t} peakValues={values} tableRow={selected}/><SolarEclipseBookPath t={t} peakValues={values} tableRow={selected}/><SolarEclipseBookLocal t={t} peakValues={values} tableRow={selected}/></div>}
  </details>;
}
