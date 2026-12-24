import React from 'react';

// Presentation only: the published body remains ordinary editable text. Never
// infer a verified observation or trust a post's claimed calculation status.
const INTRO = 'Hasil perhitungan (simulasi, bukan pengamatan terverifikasi).';
const HISAB_INTRO = 'Hasil perhitungan (simulasi, bukan rukyat terverifikasi).';
const CLOSING = 'Periksa parameter, metode, dan sumber lokasi sebelum digunakan.';
const HISAB_CLOSING = 'Periksa tanggal, metode, koordinat, elevasi, dan zona waktu sebelum menggunakan hasil.';

export function parseCalculationBody(body, title = '') {
  if (typeof body !== 'string') return null;
  const lines = body.trim().split(/\r?\n/).map(line => line.trim());
  if (lines.length < 4 || ![INTRO, HISAB_INTRO].includes(lines[0])) return null;
  const last = lines.at(-1);
  if (![CLOSING, HISAB_CLOSING].includes(last)) return null;
  const content = lines.slice(lines[1] === title ? 2 : 1, -1).filter(Boolean);
  if (!content.length) return null;
  // Separate semicolon-delimited fields without interpreting units or changing
  // values. Do not split on a colon: times such as 19:10 contain one.
  const rows = content.flatMap(line => line.includes('; ') ? line.split(/;\s*/) : [line]);
  return { rows, note: last };
}

export default function CalculationPostBody({ body, title, t = (id) => id }) {
  const parsed = parseCalculationBody(body, title);
  if (!parsed) return <p>{body}</p>;
  return <section className="calculation-post" aria-label={t('Ringkasan perhitungan', 'Calculation summary')}>
    <div className="calculation-post-badge">{t('SIMULASI · BUKAN RUKYAT TERVERIFIKASI', 'SIMULATION · NOT A VERIFIED SIGHTING')}</div>
    <ul className="calculation-post-rows">{parsed.rows.map((line, index) => <li key={index}>{line}</li>)}</ul>
    <p className="calculation-post-note">{parsed.note}</p>
  </section>;
}
