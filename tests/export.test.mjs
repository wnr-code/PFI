import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHisab, SITES } from '../src/lib/astro.js';
import { exportReport, reportSections, resultRows } from '../src/lib/export.js';

test('hisab report export requires an accountable signed-in publisher', async () => {
  const site = SITES.find((item) => item.id === 'tasik');
  const result = calculateHisab({ start: '2013-08-08', day: 1, month: 10, year: 1434 }, site);
  await assert.rejects(exportReport(result, 'id', 'pdf'), /Masuk ke akun PFI/);
});

test('hisab report marks muktsul unavailable instead of inventing a moonset below the horizon', () => {
  const site = SITES.find((item) => item.id === 'tasik');
  const result = calculateHisab({ start: '2026-07-15', day: 1, month: 2, year: 1448 }, site);
  const kitabRows = Object.fromEntries(reportSections(result, 'id')[2].rows);
  assert.equal(kitabRows['Muktsul hilal'], 'Tidak dihitung (hc tidak positif)');
  assert.equal(kitabRows['Perkiraan Bulan terbenam'], '—');
});

test('hisab report preserves seconds and formats angular results as DMS', () => {
  const site = SITES.find((item) => item.id === 'tasik');
  const result = calculateHisab({ start: '2013-08-08', day: 1, month: 10, year: 1434 }, site);
  const rows = Object.fromEntries(resultRows(result, 'id'));
  assert.match(rows['Ijtimak tabel kitab'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  assert.match(rows['Waktu ijtimak'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  assert.match(rows['Matahari terbenam'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  for (const label of ['Tinggi Bulan modern', 'Tinggi Ad-Durrul Aniq', 'Tinggi geosentris (kitab)', 'Elongasi geosentris', 'Azimut Bulan', 'Azimut Matahari']) {
    assert.match(rows[label], /^−?\d+° \d{2}′ \d{2}\.\d{2}″$/, label);
  }
  const sections = reportSections(result, 'id');
  assert.deepEqual(sections.map((section) => section.title), ['Ringkasan perhitungan', 'Astronomi modern', 'Koreksi Ad-Durrul Aniq', 'Sumber dan jejak audit']);
  const kitabRows = Object.fromEntries(sections[2].rows);
  for (const label of ['Tinggi Matahari (hm)', 'Azimut Bulan (azc)', 'Azimut Matahari (azm)', 'Paralaks horizontal (HP)', 'Paralaks Bulan (P)', 'Setelah paralaks (hc−P)', 'Refraksi', 'Kerendahan ufuk', 'Semidiameter Bulan', 'Tinggi terkoreksi', 'Elongasi geosentris', 'Elo′ rumus kitab (hibrida)', 'Beda azimut (z)', 'Beda tinggi (Y)', 'Jarak sudut (C)']) {
    assert.match(kitabRows[label], /^−?\d+° \d{2}′ \d{2}\.\d{2}″$/, label);
  }
  assert.match(kitabRows['Ijtimak kitab UTC (ΔT Astronomy Engine)'], /2013-08-06T/);
  assert.match(kitabRows['T1 (212.2495°)'], /hari/);
  assert.match(kitabRows['Jarak Bumi–Bulan (r)'], /^[\d.]+ km$/);
  assert.match(kitabRows['Perkiraan Bulan terbenam'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  assert.match(kitabRows['Nurul Hilal (ephemeris hibrida)'], /^\d+\.\d{3}%$/);
  assert.ok(['Selatan Matahari', 'Utara Matahari'].includes(kitabRows['Posisi hilal']));
  const auditRows = Object.fromEntries(sections[3].rows);
  assert.match(auditRows['Status model kitab'], /Koreksi hibrida/);
  assert.match(auditRows['Cakupan kitab terverifikasi'], /hc′/);
  assert.match(auditRows['Cakupan kitab tertunda'], /tabel anomali Nurul Hilal/i);
});

test('report supports custom UTC+14 without an invalid IANA time zone', () => {
  const site = { ...SITES[0], id: 'custom', offset: 14 };
  const result = calculateHisab({ start: '2013-08-08', day: 1, month: 10, year: 1434 }, site);
  const rows = Object.fromEntries(resultRows(result, 'id'));
  assert.match(rows['Waktu ijtimak'], /UTC\+14/);
  assert.match(rows['Matahari terbenam'], /UTC\+14/);
});
