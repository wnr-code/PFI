import React, { useState } from 'react';
import { nurulHilalAdDurrul } from '../lib/adDurrul.js';

// This independent worksheet requires book-data inputs at the observation time;
// it must not silently substitute conjunction arguments or modern ephemerides.
export function NurulHilalManual({ t, expanded = false }) {
  const [inputs, setInputs] = useState({ elongation: '', lunarAnomaly: '', solarAnomaly: '' });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fields = [
    ['elongation', t('Elongasi geosentris (Elo)', 'Geocentric elongation (Elo)'), 180],
    ['lunarAnomaly', t('Khassah Qamar (A)', 'Lunar anomaly (A)'), 360],
    ['solarAnomaly', t('Khassah Syams (m)', 'Solar anomaly (m)'), 360],
  ];
  const calculate = (event) => {
    event.preventDefault();
    try {
      if (fields.some(([key]) => inputs[key].trim() === '')) throw new Error('missing');
      const calculated = nurulHilalAdDurrul(Object.fromEntries(fields.map(([key]) => [key, Number(inputs[key])])));
      setResult(calculated); setError('');
    } catch {
      setResult(null);
      setError(t('Isi semua nilai dalam derajat desimal: elongasi 0–180°, A dan m 0–360°.', 'Enter all values in decimal degrees: elongation 0–180°, A and m 0–360°.'));
    }
  };
  return <details open={expanded || undefined} className="nurul-manual">
    <summary>{t('Hitung Nurul Hilal dari tabel kitab (input manual)', 'Calculate book-table crescent illumination (manual input)')}</summary>
    <p>{t('Masukkan Elo, A, dan m dari data hilal pada waktu pengamatan dalam derajat desimal. Jangan gunakan anomali saat ijtimak. Kalkulator ini terpisah dari hasil otomatis yang masih memakai ephemeris modern.', 'Enter Elo, A and m from crescent data at observation time in decimal degrees. Do not use conjunction anomalies. This worksheet is separate from the automatic result, which still uses modern ephemeris.')}</p>
    <form onSubmit={calculate} noValidate>
      <div className="nurul-manual-fields">{fields.map(([key, label, max]) => <label key={key}>{label}<input type="number" inputMode="decimal" min="0" max={max} step="any" value={inputs[key]} onChange={event => { setInputs({ ...inputs, [key]: event.target.value }); setResult(null); setError(''); }} placeholder={`0–${max}`} /></label>)}</div>
      <button type="submit" className="btn secondary">{t('Hitung Nurul Hilal tabel', 'Calculate table illumination')}</button>
    </form>
    {error && <p role="alert" className="nurul-manual-error">{error}</p>}
    {result && <div role="status" className="nurul-manual-result"><strong>{t('Nurul Hilal tabel', 'Table illumination')}: {result.percent.toFixed(4)}%</strong><p>{t('Sudut fase i', 'Phase angle i')}: {result.phaseAngle.toFixed(6)}° · {t('Interpolasi', 'Interpolation')}: {result.lower}° ({result.lowerPercent.toFixed(2)}%) → {result.upper}° ({result.upperPercent.toFixed(2)}%).</p><small>{t('Rumus hlm. 29; tabel Nurul Qamar hlm. 256. Ketelitian bergantung pada data masukan dan pembulatan tabel.', 'Formula p. 29; Nurul Qamar table p. 256. Precision depends on the input data and table rounding.')}</small></div>}
  </details>;
}
