// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import CalculationPostBody, { parseCalculationBody } from '../src/components/CalculationPostBody.jsx';

const title = 'Hisab Syawal · Tasikmalaya';
const body = `Hasil perhitungan (simulasi, bukan rukyat terverifikasi).\n${title}\nLintang -7.32, bujur 108.21; elevasi 350 m.\nTinggi hilal modern 3° 10′; Ad-Durrul Aniq 2° 55′; elongasi 6° 40′.\nPeriksa tanggal, metode, koordinat, elevasi, dan zona waktu sebelum menggunakan hasil.`;

describe('calculation community post', () => {
  it('preserves all published measurements and shows them as unclipped rows', () => {
    const { container } = render(<CalculationPostBody body={body} title={title}/>);
    const rows = container.querySelectorAll('.calculation-post-rows li');
    expect(rows.length).toBe(5);
    for (const value of ['Lintang -7.32, bujur 108.21','elevasi 350 m','Tinggi hilal modern 3° 10′','Ad-Durrul Aniq 2° 55′','elongasi 6° 40′']) {
      expect(container.textContent).toContain(value);
    }
    expect(screen.getByText(/Bukan rukyat/i)).toBeTruthy();
    expect(within(container.querySelector('.calculation-post')).getByText(/Periksa tanggal/)).toBeTruthy();
  });
  it('keeps free-form and incomplete posts as plain text without claiming simulation', () => {
    expect(parseCalculationBody('Hasil perhitungan (simulasi, bukan rukyat terverifikasi).\nBelum lengkap')).toBeNull();
    const { container } = render(<CalculationPostBody body={'Catatan biasa\nbaris kedua'} title="Catatan"/>);
    expect(container.querySelector('.calculation-post')).toBeNull();
    expect(screen.getByText(/Catatan biasa/).textContent).toContain('baris kedua');
  });
  it('handles field calculator posts and keeps long user-edited lines intact', () => {
    const long = 'A'.repeat(400);
    const field = `Hasil perhitungan (simulasi, bukan pengamatan terverifikasi).\nKiblat · Kota\nTanggal 2026-12-18, waktu 19:10, UTC+7.\nArah kiblat 294.3°\n${long}\nPeriksa parameter, metode, dan sumber lokasi sebelum digunakan.`;
    const { container } = render(<CalculationPostBody body={field} title="Kiblat · Kota"/>);
    expect(container.querySelectorAll('.calculation-post-rows li')).toHaveLength(3);
    expect(container.textContent).toContain(long);
  });
});
