import React, { useState } from 'react';
import { dataMatahariBulanKitab } from '../lib/adDurrulHilal.js';
import { HilalMotionInputs } from './HilalMotionInputs.jsx';
import { HilalHorizonKitab } from './HilalHorizonKitab.jsx';

const definitions = [
  ['S', 'Wasat Syams (S)', 360], ['m', 'Khassah Syams (m)', 360],
  ['M', 'Wasat Qamar (M)', 360], ['A', 'Khassah Qamar (A)', 360],
  ['N', 'Hisshah (N)', 360], ['D', 'Bu’du (D)', 360], ['O', 'Mail Kulli (O)', 90],
];
const blank = () => Object.fromEntries(definitions.map(([name]) => [name, '']));

export function HilalTableManual({ t, expanded = false }) {
  const [inputs, setInputs] = useState(blank);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [horizonSeed, setHorizonSeed] = useState({ST:'',longitude:''});
  function calculate(event) {
    event.preventDefault();
    try {
      if (definitions.some(([name]) => !inputs[name].trim())) throw new Error('missing');
      setResult(dataMatahariBulanKitab(Object.fromEntries(definitions.map(([name]) => [name, Number(inputs[name])]))));
      setError('');
    } catch {
      setResult(null);
      setError(t('Isi semua data dengan derajat desimal: S, m, M, A, N dan D dari 0 hingga kurang dari 360; O dari 0 hingga 90.', 'Enter all data in decimal degrees: S, m, M, A, N and D from 0 to less than 360; O from 0 to 90.'));
    }
  }
  return <details open={expanded || undefined} className="nurul-manual hilal-manual">
    <summary>{t('Hitung data Matahari dan Bulan dari tabel kitab (input manual)', 'Calculate book-table Sun and Moon data (manual input)')}</summary>
    <p>{t('Isi data awal dari tabel gerak di bawah atau masukkan langsung data kitab pada waktu dan lokasi pengamatan setelah koreksi bujur Sampang. Lembar ini menghitung bujur, lintang, jarak, deklinasi dan asensiorekta dengan tabel ta’dil hlm. 246–256; lanjutkan ke lembar horizon untuk menghitung tinggi hilal.', 'Fill the initial data from the motion tables below or enter book data directly for observation time and location after the Sampang longitude correction. This worksheet computes longitude, latitude, distance, declination and right ascension using correction tables pp. 246–256; continue to the horizon worksheet for crescent altitude.')}</p>
    <HilalMotionInputs t={t} onInvalidate={() => { setInputs(blank()); setResult(null); setHorizonSeed({ST:'',longitude:''}); }} onApply={(data, source) => { setHorizonSeed({ST:String(data.ST),longitude:String(source.input.longitude),site:source.observationSite}); setInputs(Object.fromEntries(definitions.map(([name]) => [name, String(data[name])]))); setResult(null); setError(''); }} />
    <form onSubmit={calculate} noValidate>
      <div className="nurul-manual-fields">{definitions.map(([name, label, max]) => <label key={name}>{label} (°)<input type="number" inputMode="decimal" step="any" min="0" max={max} value={inputs[name]} onChange={event => {setInputs({...inputs,[name]:event.target.value});setResult(null);setHorizonSeed({ST:'',longitude:''});setError('');}} placeholder={name === 'O' ? '0–90' : '0–<360'} /></label>)}</div>
      <button type="submit" className="btn secondary">{t('Hitung data tabel kitab', 'Calculate book-table data')}</button>
    </form>
    {error && <p role="alert" className="nurul-manual-error">{error}</p>}
    {result && <div className="nurul-manual-result" role="status">
      <strong>{t('Hasil data tabel kitab', 'Book-table data result')}</strong>
      <dl className="hilal-manual-results">
        {[[t('Bujur Matahari','Solar longitude'),result.solarLongitude,'°'],[t('Deklinasi Matahari','Solar declination'),result.solarDeclination,'°'],[t('Asensiorekta Matahari','Solar right ascension'),result.solarRightAscension,'°'],[t('Jarak Matahari','Solar distance'),result.solarDistanceAU,' AU'],[t('Bujur Bulan','Lunar longitude'),result.lunarLongitude,'°'],[t('Lintang Bulan','Lunar latitude'),result.lunarLatitude,'°'],[t('Deklinasi Bulan','Lunar declination'),result.lunarDeclination,'°'],[t('Asensiorekta Bulan','Lunar right ascension'),result.lunarRightAscension,'°'],[t('Jarak Bulan','Lunar distance'),result.lunarDistanceKm,' km']].map(([label,value,unit])=><div key={label}><dt>{label}</dt><dd>{value.toFixed(4)}{unit}</dd></div>)}
      </dl>
      <details className="hilal-manual-trace"><summary>{t('Lihat 21 ta’dil dan argumennya', 'View 21 corrections and arguments')}</summary><ul>{Object.entries(result.corrections).map(([name, item])=><li key={name}><b>{name}</b><span>{item.argument.toFixed(4)}°</span><span>{item.value.toFixed(name.startsWith('R') ? 5 : 4)} {name.startsWith('r') ? 'km' : name.startsWith('R') ? 'AU' : '°'}</span></li>)}</ul></details>
      <small>{t('Hasil bergantung pada data awal manual dan pembulatan tabel. Ini belum menggantikan ephemeris otomatis atau penentuan awal bulan.', 'Results depend on manual initial data and table rounding. This does not replace the automatic ephemeris or an official month determination.')}</small>
      <HilalHorizonKitab t={t} motion={result.input} initialST={horizonSeed.ST} initialLongitude={horizonSeed.longitude} initialSite={horizonSeed.site} bindMotion={Boolean(horizonSeed.ST && horizonSeed.longitude)} />
    </div>}
  </details>;
}
