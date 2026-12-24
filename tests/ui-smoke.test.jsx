/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SITES, agenda } from '../src/lib/astro.js';
import { api } from '../src/lib/api.js';

const loc = SITES[0];
const context = {
  data: { site: loc.id, posts: [], account: null, mode: 'pemula', notify: false },
  page: 'beranda',
  site: loc.id,
  setSite: vi.fn(),
  setNotify: vi.fn(),
  t: (id) => id,
  lang: 'id',
  loc,
  events: agenda(new Date(), loc),
  tell: vi.fn(),
  update: vi.fn(),
  refreshPosts: vi.fn(async () => {}),
  logout: vi.fn(async () => {}),
  open: vi.fn(),
  close: vi.fn(),
  refresh: vi.fn(async () => {}),
  auth: { signInWithGoogle: vi.fn(async () => ({ data: {}, error: null })) },
};

vi.mock('../src/state.jsx', () => ({
  usePFI: () => context,
  go: vi.fn(),
}));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(async () => []), offlineStore: vi.fn(), offlineGet: vi.fn(async () => []) }));

import Dashboard from '../src/pages/Dashboard.jsx';
import Kalender from '../src/pages/Kalender.jsx';
import Hisab from '../src/pages/Hisab.jsx';
import { LunarEclipseBookManual } from '../src/components/LunarEclipseBookManual.jsx';
import { SolarEclipseBookManual } from '../src/components/SolarEclipseBookManual.jsx';
import Astronomi from '../src/pages/Astronomi.jsx';
import Komunitas from '../src/pages/Komunitas.jsx';
import Profil from '../src/pages/Profil.jsx';
import PetaRukyat from '../src/pages/PetaRukyat.jsx';
import Laporan from '../src/pages/Laporan.jsx';
import Kamus from '../src/pages/Kamus.jsx';
import KalkulatorLapangan, { smoothHeading } from '../src/pages/KalkulatorLapangan.jsx';
import { AuthModal } from '../src/components/AuthModal.jsx';
import { Topbar } from '../src/components/Shell.jsx';

AfterEachSetup();
function AfterEachSetup() { afterEach(() => cleanup()); }

function chooseAdvancedStep(name) {
  if (!screen.queryByRole('dialog', { name: 'Metode & kerja lanjutan' })) fireEvent.click(screen.getByRole('button', { name: /Metode dan lembar kerja lanjutan/ }));
  fireEvent.click(screen.getByRole('tab', { name }));
}

describe('PFI UI smoke tests in Happy DOM', () => {
  it('smooths compass headings across north via the short arc', () => {
    expect(smoothHeading(359, 1)).toBeCloseTo(359.36, 8);
    expect(smoothHeading(1, 359)).toBeCloseTo(0.64, 8);
    expect(smoothHeading(10, 20)).toBeCloseTo(11.8, 8);
    expect(smoothHeading(359.9, 1)).toBeGreaterThanOrEqual(0);
    expect(smoothHeading(359.9, 1)).toBeLessThan(360);
  });

  it('renders the dashboard with current astronomy data', () => {
    render(<Dashboard />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/ilmu falaq/i);
    expect(screen.getByRole('heading', {name:'Jelajahi fase Bulan'})).toBeTruthy();
    expect(screen.getByText(/Titik pengamatan/).textContent).toContain(loc.city);
    expect(screen.getAllByRole('img', { name: /Ilustrasi fase bulan, iluminasi/i })).toHaveLength(2);
    expect(screen.queryByRole('heading', { name: /Kamus istilah Falaq/i })).toBeFalsy();
  });

  it('selects the conjunction rather than an earlier full moon', () => {
    const previous = context.events;
    context.events = [
      { id: 'full', type: 'full', date: '2026-01-01T12:00:00Z', title: 'Purnama' },
      { id: 'new', type: 'new', date: '2026-01-10T12:00:00Z', title: 'Ijtimak' },
    ];
    render(<Dashboard />);
    expect(screen.getByText('Ijtimak berikutnya').parentElement.textContent).toContain('10 Januari 2026');
    context.events = previous;
  });

  it('shows in-app reminders without claiming background push delivery', () => {
    const previousData = context.data;
    const previousReminders = context.reminders;
    context.data = { ...previousData, account: { id: 'u', name: 'Anggota' }, notify: true };
    context.reminders = [{ id: 'group-a', title: 'Rukyat hari ini', kind: 'group', date: '2026-11-20' }];
    render(<Topbar />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifikasi' }));
    expect(screen.getByText('Rukyat hari ini')).toBeTruthy();
    expect(screen.getByText(/Tidak ada push atau email/)).toBeTruthy();
    context.data = previousData;
    context.reminders = previousReminders;
  });

  it('exposes the calendar and renders group agendas', () => {
    const previous = context.data;
    context.data = { ...previous, agendas: [{ id: 'a', title: 'Agenda Rukyat', date: new Date(Date.now() + 7 * 3600000).toISOString().slice(0,10), body: 'Pengamatan', group: 'g' }] };
    render(<Kalender />);
    expect(screen.getByRole('heading', {name: 'Kalender Hijriah'})).toBeTruthy();
    expect(screen.getByText('Agenda Rukyat')).toBeTruthy();
    expect(screen.getByText('Agenda Rukyat').closest('.calendar-page .agenda-item')).toBeTruthy();
    context.data = previous;
  });

  it('lays out a complete month and keeps Gregorian and Hijri dates distinct when navigating', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-21T09:49:00Z'));
    try {
      render(<Kalender />);
      expect(screen.getByText(/12 Rajab 1448/)).toBeTruthy();
      const grid = document.querySelector('.calendar-grid');
      expect(grid.querySelectorAll('.calendar-weekday')).toHaveLength(7);
      expect(grid.querySelectorAll('button.calendar-day')).toHaveLength(31);
      const today = screen.getByRole('button', { name: /21 Desember 2026.*12 Rajab 1448/ });
      expect(today.getAttribute('aria-pressed')).toBe('true');
      expect(today.querySelector('small').textContent).toBe('12 H');
      fireEvent.click(screen.getByRole('button', { name: 'Bulan berikutnya' }));
      expect(screen.getByRole('heading', { name: 'Januari 2027' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /^1 Januari 2027.*Hijriah$/ }));
      expect(screen.getByText('1 Januari 2027')).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });

  it('uses the selected date correctly at the UTC+14 boundary', () => {
    const previous = context.loc;
    context.loc = { ...loc, offset: 14 };
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-21T09:49:00Z'));
    try {
      render(<Kalender />);
      expect(screen.getByText('21 Desember 2026')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: /22 Desember 2026.*Hijriah/ }));
      expect(screen.getByText('22 Desember 2026')).toBeTruthy();
    } finally { context.loc = previous; vi.useRealTimers(); }
  });

  it('does not substitute UTC+7 for a location at UTC+0', () => {
    const previous = context.loc;
    context.loc = { ...loc, offset: 0 };
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T22:00:00Z'));
    try {
      render(<Kalender />);
      const today = screen.getByRole('button', { name: /^20 Desember 2026.*Hijriah/ });
      expect(today.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText('20 Desember 2026')).toBeTruthy();
    } finally { context.loc = previous; vi.useRealTimers(); }
  });

  it('keeps the glossary on its own searchable page', () => {
    render(<Kamus />);
    expect(screen.getByRole('heading', { level: 1, name: /Kamus Falaq/i })).toBeTruthy();
    expect(screen.getByRole('searchbox', { name: /Cari istilah Falaq/i })).toBeTruthy();
    expect(screen.getByText('Hilal')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox', { name: /Cari istilah Falaq/i }), {target:{value:'azimut'}});
    expect(screen.getByText('Azimut')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Hapus pencarian'}));
    expect(screen.getByText('Hilal')).toBeTruthy();
  });

  it('renders practical field calculators with four tools', () => {
    render(<KalkulatorLapangan />);
    expect(screen.getByRole('heading', { level: 1, name: /Kalkulator Falaq/i })).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByText(/Arah dari utara sejati/i)).toBeTruthy();
    expect(screen.getByRole('img', { name: /Kompas arah kiblat/i })).toBeTruthy();
    expect(document.querySelector('.qibla-true-north')?.textContent).toMatch(/UTARA SEJATI/i);
    expect(screen.getByText(/Mode diagram — tidak mengikuti putaran ponsel/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Informasi mode kompas/i }));
    expect(screen.getByRole('dialog', { name: /Mengapa kompas tidak bergerak/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tutup informasi/i }));
    expect(screen.getByRole('button', { name: /^Kompas Langsung Mengikuti sensor ponsel$/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Cara kalibrasi kompas langsung/i }));
    expect(screen.getByRole('dialog', { name: /Kalibrasi kompas ponsel/i }).textContent).toMatch(/angka 8/i);
    fireEvent.click(screen.getByRole('button', { name: /Tutup panduan kalibrasi/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Kompas Langsung Mengikuti sensor ponsel$/i }));
    expect(screen.getByRole('status').textContent).toMatch(/Menunggu data sensor|Sensor orientasi tidak tersedia/i);
    fireEvent.click(screen.getByRole('tab', { name: /Posisi Langit/i }));
    expect(screen.getByText(/Tinggi Matahari/i)).toBeTruthy();
    expect(screen.getByText(/Katalog lokasi/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Lintang/i), { target: { value: '91' } });
    expect(screen.getByRole('alert').textContent).toMatch(/nilai yang valid/i);
    expect(screen.queryByText(/Tinggi Matahari/i)).toBeFalsy();
  });

  it('offers sourced observation sites and preserves catalogue provenance', () => {
    render(<KalkulatorLapangan />);
    fireEvent.change(screen.getByLabelText('Lokasi tersimpan'), {target:{value:'bmkg-bali'}});
    expect(screen.getByText('Katalog lokasi')).toBeTruthy();
    expect(screen.getByRole('link',{name:/BMKG · laporan pengamatan 2021/}).getAttribute('href')).toContain('bbmkg3.bmkg.go.id');
    expect(Number(screen.getByLabelText('Lintang').value)).toBeCloseTo(-(8+44/60+19/3600), 8);
    expect(Number(screen.getByLabelText('Elevasi (meter)').value)).toBe(54);
  });

  it('shows West Java sites and warns about differing or approximate location data', () => {
    render(<KalkulatorLapangan />);
    const picker=screen.getByLabelText('Lokasi tersimpan');
    fireEvent.change(picker,{target:{value:'pob-cibeas'}});
    expect(screen.getByRole('link',{name:/Qubaca · data hisab 2024/})).toBeTruthy();
    expect(Number(screen.getByLabelText('Elevasi (meter)').value)).toBe(137);
    fireEvent.change(picker,{target:{value:'bosscha-itb'}});
    expect(screen.getByText(/Koordinat rilis pengamatan 2026/)).toBeTruthy();
    expect(Number(screen.getByLabelText('Lintang').value)).toBeCloseTo(-(6+49/60+50/3600), 8);
    expect(Number(screen.getByLabelText('Bujur').value)).toBeCloseTo(107+37/60, 8);
    expect(screen.getByRole('link',{name:/Observatorium Bosscha · rilis 2026/}).getAttribute('href')).toBe('https://bosscha.itb.ac.id/id/berita/press-release/2026-03-16-syawal-2026/');
    fireEvent.change(picker,{target:{value:'imah-noong'}});
    expect(screen.getByText(/Elevasi 1.300 m bersifat pendekatan/)).toBeTruthy();
    expect(Number(screen.getByLabelText('Lintang').value)).toBeCloseTo(-(6+49/60+56/3600), 8);
    expect(Number(screen.getByLabelText('Bujur').value)).toBeCloseTo(107+37/60+6.5/3600, 8);
    expect(Number(screen.getByLabelText('Elevasi (meter)').value)).toBe(1300);
    fireEvent.change(picker,{target:{value:'bandung-albiruni'}});
    expect(screen.getByText(/laporan lain berbeda/)).toBeTruthy();
    expect(screen.getByRole('link',{name:'Lihat laporan pembanding'})).toBeTruthy();
  });

  it('does not silently treat empty coordinates or missing GPS elevation as zero', async () => {
    const original = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (success) => success({ coords: { latitude: -7.327, longitude: 108.22, altitude: null, accuracy: 8 } }) } });
    render(<KalkulatorLapangan />);
    fireEvent.change(screen.getByLabelText(/Lintang/i), { target: { value: '' } });
    expect(screen.getByRole('alert').textContent).toMatch(/nilai yang valid/i);
    fireEvent.change(screen.getByLabelText(/Lintang/i), { target: { value: '0' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Gunakan GPS/i }));
    await waitFor(() => expect(screen.getByLabelText(/Elevasi \(meter\)/i).value).toBe(''));
    expect(screen.getByRole('alert').textContent).toMatch(/nilai yang valid/i);
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: original });
  });

  it('marks calculator GPS coordinates as manual after they are edited', async () => {
    const original = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (success) => success({ coords: { latitude: -7.327, longitude: 108.22, altitude: 351, accuracy: 8 } }) } });
    render(<KalkulatorLapangan />);
    fireEvent.click(screen.getByRole('button', { name: /Gunakan GPS/i }));
    expect(await screen.findByText(/GPS perangkat · akurasi ±8 m/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Bujur/i), { target: { value: '108.3' } });
    expect(screen.getByText(/Input manual/i)).toBeTruthy();
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: original });
  });

  it('keeps the 3D globe and 2D map in separate renderer hosts', () => {
    render(<PetaRukyat />);
    const globeButton = screen.getByRole('button', { name: /Globe 3D/i });
    const mapButton = screen.getByRole('button', { name: /Peta 2D/i });
    expect(globeButton.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.pfi-globe-canvas')).toBeTruthy();
    expect(document.querySelector('.pfi-leaflet-map')).toBeFalsy();
    fireEvent.click(mapButton);
    expect(mapButton.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.pfi-globe-canvas')).toBeFalsy();
    expect(document.querySelector('.pfi-leaflet-map')).toBeTruthy();
  });

  it('initializes the bundled 2D renderer with accessible map controls', async () => {
    render(<PetaRukyat />);
    fireEvent.click(screen.getByRole('button',{name:'Peta 2D'}));
    await waitFor(() => expect(document.querySelector('.pfi-leaflet-map.leaflet-container')).toBeTruthy());
    expect(screen.getByLabelText('Tampilan peta').value).toBe('street');
    expect(screen.getByRole('button',{name:'Lihat Indonesia'}).disabled).toBe(false);
    expect(document.querySelector('.leaflet-control-attribution')).toBeTruthy();
  });

  it('shows a branded orbit animation while refreshing map reports', async () => {
    let finish;
    api.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    render(<PetaRukyat />);
    expect((await screen.findByRole('status')).textContent).toMatch(/Memperbarui jaringan rukyat/i);
    expect(document.querySelector('.pfi-refresh-logo img')?.getAttribute('src')).toBe('/images/pfi-brand.png');
    finish([]);
    await waitFor(() => expect(screen.queryByText(/Memperbarui jaringan rukyat/i)).toBeFalsy());
  });

  it('opens verified map reports in a draggable translucent bottom sheet', async () => {
    api.mockResolvedValueOnce([{ id: 'report-1', type: 'rukyat', city: 'Tasikmalaya', title: 'Rukyat Ramadan', author: 'Ahmad', latitude: -7.3, longitude: 108.2, status: 'verified', date: '2026-11-20T10:00:00Z' }]);
    render(<PetaRukyat />);
    const report = await screen.findByRole('button', { name: /Tasikmalaya/i });
    fireEvent.click(report);
    expect(document.querySelector('.pfi-map-bottom-sheet.peek')).toBeTruthy();
    expect(screen.getByAltText(/Ilustrasi pengamatan hilal/i)).toBeTruthy();
    const handle = screen.getByRole('button', { name: /Perluas detail/i });
    fireEvent.touchStart(handle, { touches: [{ clientY: 220 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 120 }] });
    fireEvent.touchEnd(handle);
    expect(document.querySelector('.pfi-map-bottom-sheet.expanded')).toBeTruthy();
  });

  it('renders Hisab controls without unresolved component errors', () => {
    render(<Hisab />);
    expect(screen.getByRole('button', { name: /Hitung Sekarang/i })).toBeTruthy();
    expect(document.querySelectorAll('.hisab-form-grid select')).toHaveLength(2);
    for(const name of [/Bulan Hijriah/, /Lokasi Pengamatan/]) expect(screen.getByRole('combobox', {name})).toBeTruthy();
    expect(screen.getByText('Metode otomatis')).toBeTruthy();
  });

  it('discloses calculation sources before calculating and labels mobile comparison values', async () => {
    render(<Hisab />);
    expect(screen.getByText(/Ad-Durrul Aniq masih hibrida/i)).toBeTruthy();
    const details = screen.getByText(/Lihat sumber, rumus, dan bagian yang belum tersedia/i).closest('details');
    expect(details.open).toBe(false);
    fireEvent.click(details.querySelector('summary'));
    expect(details.open).toBe(true);
    expect(screen.getByText(/metode gerhana kitab belum otomatis/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Hitung Sekarang/i }));
    await screen.findByRole('tab', { name: /^Ad-Durrul Aniq$/i });
    expect(document.querySelector('.model-comparison strong[data-label="Astronomi modern"]')).toBeTruthy();
    expect(document.querySelector('.model-comparison strong[data-label="Ad-Durrul Aniq"]')).toBeTruthy();
    expect(document.querySelector('.book-table-track').textContent).toMatch(/Nurul Hilal dari tabel/);
    expect(document.querySelector('.book-table-track').textContent).toMatch(/Belum ada uji visibilitas/i);
    expect(document.querySelector('.hisab-dual-results').compareDocumentPosition(document.querySelector('.hisab-advanced')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens advanced work in a scrollable sheet and restores page scrolling on Escape', () => {
    render(<Hisab />);
    fireEvent.click(screen.getByRole('button', { name: /Metode dan lembar kerja lanjutan/ }));
    const sheet = screen.getByRole('dialog', { name: 'Metode & kerja lanjutan' });
    expect(sheet.parentElement.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Metode & kerja lanjutan' })).toBeNull();
    expect(document.body.style.overflow).not.toBe('hidden');
  });

  it('shows only the chosen advanced workflow and preserves edits between goals', () => {
    render(<Hisab />);
    expect(screen.queryByRole('dialog', { name: 'Metode & kerja lanjutan' })).toBeNull();
    chooseAdvancedStep('Rangkaian tabel hilal');
    const chain = screen.getByRole('tabpanel', { name: 'Rangkaian tabel hilal' });
    expect(chain.hidden).toBe(false);
    expect(chain.querySelector('details').open).toBe(true);
    const year = screen.getByLabelText('Tahun bulan berakhir (H)');
    fireEvent.change(year, { target: { value: '1434' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Data Matahari & Bulan' }));
    expect(chain.hidden).toBe(true);
    expect(screen.getByRole('tabpanel', { name: 'Data Matahari & Bulan' }).hidden).toBe(false);
    fireEvent.click(screen.getByRole('tab', { name: 'Rangkaian tabel hilal' }));
    expect(year.value).toBe('1434');
    fireEvent.click(screen.getByRole('button', { name: 'Tutup lembar lanjutan' }));
    expect(screen.queryByRole('dialog', { name: 'Metode & kerja lanjutan' })).toBeNull();
    chooseAdvancedStep('Rangkaian tabel hilal');
    expect(screen.getByLabelText('Tahun bulan berakhir (H)').value).toBe('1434');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Rangkaian tabel hilal' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Data Matahari & Bulan' }).getAttribute('aria-selected')).toBe('true');
  });

  it('selects and fills the book observation day after validating conjunction timing', () => {
    render(<Hisab />);
    chooseAdvancedStep('Data Matahari & Bulan');
    for (const [label,value] of [['Tahun tabel (H)','1434'],['Bulan tabel (1–12)','8'],['Bujur lokasi (°)','113.25']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByText(/Pilih perkiraan waktu pengamatan dari ijtimak kitab/));
    for (const [label,value] of [['Lintang pengamatan (°)','-7.2'],['Elevasi pengamatan (m)','5'],['Zona pengamatan UTC','7']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByRole('button',{name:'Pilih dan isi waktu kitab'}));
    expect(screen.getByLabelText('Tanggal tabel (1–31)').value).toBe('29');
    expect(screen.getByLabelText('Waktu pengamatan LMT').value).toBe('17:57:07');
    fireEvent.click(screen.getByRole('button',{name:'Isi data awal kitab'}));
    expect(screen.getByLabelText('Khassah Qamar (A) (°)').value).toBe('195.9644');
    fireEvent.change(screen.getByLabelText('Lintang pengamatan (°)'),{target:{value:'-6'}});
    expect(screen.getByLabelText('Tanggal tabel (1–31)').value).toBe('');
    expect(screen.getByLabelText('Waktu pengamatan LMT').value).toBe('');
    expect(screen.getByLabelText('Khassah Qamar (A) (°)').value).toBe('');
  });

  it('calculates book-table sunset and fills the motion-table LMT without hiding source', () => {
    render(<Hisab />);
    chooseAdvancedStep('Data Matahari & Bulan');
    for (const [label,value] of [['Tahun tabel (H)','1434'],['Bulan tabel (1–12)','8'],['Tanggal tabel (1–31)','29'],['Bujur lokasi (°)','113.25']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByText(/Hitung perkiraan ghurub LMT dari tabel kitab/));
    for (const [label,value] of [['Bulan Masehi tabel (1–12)','7'],['Tanggal Masehi tabel','8'],['Lintang lokasi (°)','-7.2'],['Elevasi ghurub (m)','5'],['Zona waktu ghurub UTC','7']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung dan isi ghurub LMT'}));
    expect(screen.getByLabelText('Waktu pengamatan LMT').value).toBe('17:57:07');
    expect(screen.getByText(/Ghurub LMT: 17:57:07/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Isi data awal kitab'}));
    expect(screen.getByLabelText('Wasat Syams (S) (°)').value).toBe('106.542');
    fireEvent.change(screen.getByLabelText('Lintang lokasi (°)'),{target:{value:'-6'}});
    expect(screen.getByLabelText('Waktu pengamatan LMT').value).toBe('');
    expect(screen.getByLabelText('Wasat Syams (S) (°)').value).toBe('');
  });

  it('binds horizon inputs to the ghurub and motion source until recalculated', () => {
    render(<Hisab />);
    chooseAdvancedStep('Data Matahari & Bulan');
    for (const [label,value] of [['Tahun tabel (H)','1434'],['Bulan tabel (1–12)','8'],['Tanggal tabel (1–31)','29'],['Bujur lokasi (°)','113.25'],['Bulan Masehi tabel (1–12)','7'],['Tanggal Masehi tabel','8'],['Lintang lokasi (°)','-7.2'],['Elevasi ghurub (m)','5'],['Zona waktu ghurub UTC','7']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung dan isi ghurub LMT'}));
    fireEvent.click(screen.getByRole('button',{name:'Isi data awal kitab'}));
    fireEvent.click(screen.getByRole('button',{name:'Hitung data tabel kitab'}));
    for(const [label,value] of [['Lintang (°; utara positif)','-7.2'],['Elevasi (m)','5'],['Bujur (°; timur positif)','113.25']]) {
      const field=screen.getByLabelText(label);expect(field.value).toBe(value);expect(field.readOnly).toBe(true);
    }
    const st=screen.getByLabelText('Waktu najmi ST (°)');expect(st.readOnly).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Hitung horizon dari tabel kitab'}));
    expect(screen.getByText('Hasil horizon tabel kitab')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Lintang lokasi (°)'),{target:{value:'-6'}});
    expect(screen.queryByText('Hasil horizon tabel kitab')).toBeNull();
    expect(screen.getByLabelText('Waktu pengamatan LMT').value).toBe('');
  });

  it('clears the prior source card when another method supplies the same date and time', () => {
    render(<Hisab />);
    chooseAdvancedStep('Data Matahari & Bulan');
    for (const [label,value] of [['Tahun tabel (H)','1434'],['Bulan tabel (1–12)','8'],['Tanggal tabel (1–31)','29'],['Bujur lokasi (°)','113.25'],['Bulan Masehi tabel (1–12)','7'],['Tanggal Masehi tabel','8'],['Lintang lokasi (°)','-7.2'],['Elevasi ghurub (m)','5'],['Zona waktu ghurub UTC','7']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung dan isi ghurub LMT'}));
    expect(screen.getByText(/Ghurub LMT: 17:57:07/)).toBeTruthy();
    for(const [label,value] of [['Lintang pengamatan (°)','-7.2'],['Elevasi pengamatan (m)','5'],['Zona pengamatan UTC','7']]) fireEvent.change(screen.getByLabelText(label),{target:{value}});
    fireEvent.click(screen.getByRole('button',{name:'Pilih dan isi waktu kitab'}));
    expect(screen.getByText(/Perkiraan pengamatan: 2013-07-08/)).toBeTruthy();
    expect(screen.getByLabelText('Waktu pengamatan LMT').value).toBe('17:57:07');
    expect(screen.queryByText(/Ghurub LMT: 17:57:07/)).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Hitung dan isi ghurub LMT'}));
    expect(screen.getByText(/Ghurub LMT: 17:57:07/)).toBeTruthy();
    expect(screen.queryByText(/Perkiraan pengamatan: 2013-07-08/)).toBeNull();
  });

  it('fills book ephemeris from motion tables with a Sampang longitude correction', () => {
    render(<Hisab />);
    chooseAdvancedStep('Data Matahari & Bulan');
    for (const [label,value] of [['Tahun tabel (H)','1434'],['Bulan tabel (1–12)','9'],['Tanggal tabel (1–31)','30'],['Waktu pengamatan LMT','17:59:14'],['Bujur lokasi (°)','114.3614166667']]) {
      fireEvent.change(screen.getByLabelText(label),{target:{value}});
    }
    fireEvent.click(screen.getByRole('button',{name:'Isi data awal kitab'}));
    expect(screen.getByLabelText('Wasat Syams (S) (°)').value).toBe('136.1099');
    expect(screen.getByLabelText('Khassah Qamar (A) (°)').value).toBe('227.8929');
    fireEvent.click(screen.getByRole('button',{name:'Hitung data tabel kitab'}));
    expect(screen.getByText('399419.8034 km')).toBeTruthy();
    fireEvent.click(screen.getByText('Lanjutkan ke data horizon kitab'));
    expect(screen.getByLabelText('Waktu najmi ST (°)').value).toBe('111.5498');
    expect(screen.getByLabelText('Waktu najmi ST (°)').readOnly).toBe(true);
    expect(screen.getByLabelText('Bujur (°; timur positif)').readOnly).toBe(true);
    expect(screen.getByLabelText('Lintang (°; utara positif)').readOnly).toBe(false);
    fireEvent.change(screen.getByLabelText('Lintang (°; utara positif)'),{target:{value:'-8.6573666667'}});
    fireEvent.change(screen.getByLabelText('Elevasi (m)'),{target:{value:'2'}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung horizon dari tabel kitab'}));
    expect(screen.getByText('3.2877°')).toBeTruthy();
    expect(screen.getByText('0.4525%')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Bujur lokasi (°)'),{target:{value:'113.25'}});
    expect(screen.getByLabelText('Wasat Syams (S) (°)').value).toBe('');
    expect(screen.queryByText('399419.8034 km')).toBeNull();
  });

  it('calculates book-table ephemeris from clearly marked manual inputs', () => {
    render(<Hisab />);
    chooseAdvancedStep('Data Matahari & Bulan');
    fireEvent.click(screen.getByRole('button', { name: /Hitung data tabel kitab/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Isi semua data/);
    for (const [label, value] of [['Wasat Syams (S)', '136.1099'], ['Khassah Syams (m)', '212.9386'], ['Wasat Qamar (M)', '144.5791'], ['Khassah Qamar (A)', '227.8929'], ['Hisshah (N)', '282.5523'], ['Bu’du (D)', '8.4695'], ['Mail Kulli (O)', '23.437522']]) {
      fireEvent.change(screen.getByLabelText(`${label} (°)`), { target: { value } });
    }
    fireEvent.click(screen.getByRole('button', { name: /Hitung data tabel kitab/i }));
    expect(screen.getByRole('status').textContent).toContain('399419.8034 km');
    expect(screen.getByRole('status').textContent).toContain('135.0871°');
    expect(screen.getByText(/Lihat 21 ta’dil/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Wasat Syams (S) (°)'), {target:{value:'0'}});
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('calculates the book global solar peak from explicit elements, without claiming visibility', () => {
    render(<SolarEclipseBookManual t={context.t} />);
    fireEvent.click(screen.getByText(/Lembar puncak gerhana Matahari global kitab/));
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak global kitab'}));
    expect(screen.getByRole('alert').textContent).toMatch(/Isi semua/);
    for (const [name,value] of [['A0','-0.06240'],['B0','0.25389'],['A1','0.55020'],['B1','0.17210'],['R0','0.53887'],['R1','-0.00007'],['S0','-0.00723'],['S1','-0.00007'],['TD (jam ET / ET hours)','2'],['ΔT (detik / seconds)','69.6']]) {
      fireEvent.change(screen.getByLabelText(name),{target:{value}});
    }
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak global kitab'}));
    expect(screen.getByRole('status').textContent).toContain('01:57:08.99');
    expect(screen.getByRole('status').textContent).toContain('hari relatif TD +0');
    expect(screen.getByText(/tidak memastikan gerhana terjadi/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('A0'),{target:{value:''}});
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('loads a solar eclipse book row with explicit Delta T and clears its provenance when edited', () => {
    render(<SolarEclipseBookManual t={context.t} />);
    fireEvent.click(screen.getByText(/Lembar puncak gerhana Matahari global kitab/));
    fireEvent.change(screen.getByLabelText('Tahun Masehi pada tabel'),{target:{value:'2016'}});
    fireEvent.change(screen.getByLabelText('Baris elemen kitab'),{target:{value:'2016-03-09'}});
    expect(screen.getByLabelText('A0').value).toBe('-0.0624');
    expect(screen.getByLabelText('ΔT (detik / seconds)').value).toBe('');
    fireEvent.click(screen.getByRole('button',{name:'Isi perkiraan ΔT dari rumus kitab'}));
    expect(Number(screen.getByLabelText('ΔT (detik / seconds)').value)).toBeCloseTo(69.6,0);
    fireEvent.change(screen.getByLabelText('ΔT (detik / seconds)'),{target:{value:'69.6'}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak global kitab'}));
    expect(screen.getByRole('status').textContent).toContain('2016-03-09 · 01:57:08.99');
    fireEvent.change(screen.getByLabelText('A0'),{target:{value:'0'}});
    expect(screen.getByLabelText('Baris elemen kitab').value).toBe('');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('loads historical printed elements without assuming a UT calendar date and reports unavailable years', () => {
    render(<SolarEclipseBookManual t={context.t} />);
    fireEvent.change(screen.getByLabelText('Tahun Masehi pada tabel'),{target:{value:'1000'}});
    expect(screen.getByRole('status').textContent).toMatch(/Tidak ada baris/);
    fireEvent.change(screen.getByLabelText('Tahun Masehi pada tabel'),{target:{value:'621'}});
    fireEvent.change(screen.getByLabelText('Baris elemen kitab'),{target:{value:'0621-08-23'}});
    expect(screen.getByLabelText('A0').value).toBe('0.0703');
    expect(screen.queryByRole('button',{name:'Isi perkiraan ΔT dari rumus kitab'})).toBeNull();
    fireEvent.change(screen.getByLabelText('ΔT (detik / seconds)'),{target:{value:'10000'}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak global kitab'}));
    expect(screen.getByRole('status').textContent).toContain('hari relatif TD');
    expect(screen.getByRole('status').textContent).not.toContain('0621-');
    expect(screen.getByText(/kalender tanggal cetak belum dipastikan/)).toBeTruthy();
  });

  it('calculates lunar book peak and clears the result when inputs change', () => {
    render(<LunarEclipseBookManual t={context.t} />);
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak gerhana Bulan kitab'}));
    expect(screen.getByRole('alert').textContent).toMatch(/Isi semua/);
    for (const [name,value] of [['x0','389.9423'],['y0','1404.0205'],['x1','1587.2417'],['y1','-485.7107'],['L10','5156.8307'],['L11','0.8437'],['L20','3237.9299'],['L21','0.8668'],['Sc0','889.8820'],['Sc1','0.1817'],['TD (jam ET / ET hours)','12'],['ΔT (detik / seconds)','69.1']]) fireEvent.change(screen.getByLabelText(name),{target:{value}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak gerhana Bulan kitab'}));
    expect(screen.getByRole('status').textContent).toContain('12:00:13.24');
    expect(screen.getByRole('status').textContent).toContain('1.00084700');
    expect(screen.getByRole('status').textContent).toContain('Total');
    fireEvent.change(screen.getByLabelText('x0'),{target:{value:'0'}});
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('selects lunar book rows while retaining explicit Delta T and flags unusual historic values', () => {
    render(<LunarEclipseBookManual t={context.t} />);
    const year=screen.getByLabelText('Tahun Masehi pada tabel Bulan');
    const row=screen.getByLabelText('Baris elemen Bulan kitab');
    fireEvent.change(year,{target:{value:'1000'}});
    expect(screen.getByRole('status').textContent).toMatch(/Tidak ada baris Bulan/);
    fireEvent.change(year,{target:{value:'624'}});
    expect(screen.getByRole('option',{name:/0624-01-11/}).disabled).toBe(true);
    expect(screen.getByRole('option',{name:/0624-07-06/}).disabled).toBe(true);
    fireEvent.change(row,{target:{value:'0624-06-07'}});
    fireEvent.change(screen.getByLabelText('ΔT (detik / seconds)'),{target:{value:'10000'}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak gerhana Bulan kitab'}));
    expect(screen.getByRole('status').textContent).not.toContain('0624-');
    fireEvent.change(year,{target:{value:'2017'}});
    fireEvent.change(row,{target:{value:'2017-08-07'}});
    expect(screen.getByLabelText('x0').value).toBe('-1189.9133');
    expect(screen.getByLabelText('ΔT (detik / seconds)').value).toBe('');
    fireEvent.click(screen.getByRole('button',{name:'Isi perkiraan ΔT dari rumus kitab'}));
    expect(Number(screen.getByLabelText('ΔT (detik / seconds)').value)).toBeGreaterThan(60);
    fireEvent.change(screen.getByLabelText('ΔT (detik / seconds)'),{target:{value:'70.3'}});
    fireEvent.click(screen.getByRole('button',{name:'Hitung puncak gerhana Bulan kitab'}));
    expect(screen.getByRole('status').textContent).toContain('2017-08-07 · 18:20:37.09');
    fireEvent.change(screen.getByLabelText('x0'),{target:{value:'0'}});
    expect(row.value).toBe(''); expect(screen.queryByRole('status')).toBeNull();
  });

  it('calculates manual Nurul Hilal from observation-time book inputs', () => {
    render(<Hisab />);
    chooseAdvancedStep('Nurul Hilal manual');
    fireEvent.click(screen.getByRole('button', { name: /Hitung Nurul Hilal tabel/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Isi semua nilai/);
    fireEvent.change(screen.getByLabelText(/Elongasi geosentris \(Elo\)/), { target: { value: '7.6671972222' } });
    fireEvent.change(screen.getByLabelText(/^Khassah Qamar \(A\)$/), { target: { value: '227.8929' } });
    fireEvent.change(screen.getByLabelText(/^Khassah Syams \(m\)$/), { target: { value: '212.9386' } });
    fireEvent.click(screen.getByRole('button', { name: /Hitung Nurul Hilal tabel/i }));
    expect(screen.getByRole('status').textContent).toContain('0.4525%');
    fireEvent.change(screen.getByLabelText(/^Khassah Qamar \(A\)$/), { target: { value: '200' } });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('explains kitab correction terms through dismissible information tips', async () => {
    render(<Hisab />);
    fireEvent.click(screen.getByRole('button', { name: /Hitung Sekarang/i }));
    fireEvent.click(await screen.findByRole('tab', { name: /^Ad-Durrul Aniq$/i }));
    expect(await screen.findByText(/Urutan perhitungan dan rujukan/i)).toBeTruthy();
    expect(screen.getByRole('region', { name: /Ijtimak tabel kitab/i })).toBeTruthy();
    expect(screen.getByText(/Data hilal di bawah tetap menggunakan sunset dan ephemeris modern/i)).toBeTruthy();
    expect(screen.getByText('P = HP × cos hc')).toBeTruthy();
    expect(screen.getByText('C = acos(cos z × cos Y)')).toBeTruthy();
    const info = await screen.findByRole('button', { name: /Tinggi geosentris · informasi/i });
    fireEvent.click(info);
    expect(screen.getByText(/sebelum koreksi pengamat seperti paralaks dan refraksi/i)).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Tinggi geosentris/i })).toBeFalsy();
  });

  it('discloses reference and actual sunset date when conjunction is after the previous sunset', () => {
    const previous=context.data;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-10T12:00:00Z'));
      context.data={...previous,site:'tasik'};
      render(<Hisab />);
      fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
      expect(screen.getByText(/Tanggal 1 acuan Umm al-Qura/).textContent).toMatch(/2026-02-18/);
      expect(screen.getByText(/Tanggal sunset berbeda dari hari sebelum acuan/)).toBeTruthy();
      const text=document.querySelector('.hisab-time-strip').textContent;
      expect(text).toMatch(/17 Feb 2026/);expect(text).toMatch(/18 Feb 2026/);
    } finally {context.data=previous;vi.useRealTimers();}
  });

  it('offers reference-eve sunset and warns when conjunction has not yet occurred', () => {
    const previous=context.data;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-10T12:00:00Z'));
      context.data={...previous,site:'tasik'};
      render(<Hisab />);
      fireEvent.change(screen.getByLabelText('Waktu pengamatan'),{target:{value:'reference-eve'}});
      fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
      expect(screen.getByText(/Sunset terjadi sebelum atau tepat saat ijtimak modern/)).toBeTruthy();
      expect(screen.getAllByText('Belum ijtimak').length).toBeGreaterThanOrEqual(2);
      expect(document.querySelector('.hisab-time-strip').textContent).toMatch(/−00:50:/);
      expect(screen.getByText(/Perhitungan memakai sunset pada hari sebelum tanggal acuan/)).toBeTruthy();
      expect(api).toHaveBeenCalledWith('/api/hisab','POST',expect.objectContaining({observationMode:'reference-eve'}));
    } finally {context.data=previous;vi.useRealTimers();}
  });

  it('supports an explicitly selected sunset date and labels the resulting context', () => {
    const previous=context.data;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-10T12:00:00Z'));
      context.data={...previous,site:'tasik'};
      render(<Hisab />);
      fireEvent.change(screen.getByLabelText('Waktu pengamatan'),{target:{value:'manual-date'}});
      fireEvent.change(screen.getByLabelText('Tanggal sunset lokal'),{target:{value:'2026-02-19'}});
      fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
      expect(screen.getByText(/memakai tanggal sunset lokal yang dipilih pengguna/)).toBeTruthy();
      expect(document.querySelector('.hisab-time-strip').textContent).toMatch(/19 Feb 2026/);
      expect(api).toHaveBeenCalledWith('/api/hisab','POST',expect.objectContaining({observationMode:'manual-date',observationDate:'2026-02-19'}));
    } finally {context.data=previous;vi.useRealTimers();}
  });

  it('resolves a past manual sunset against its own Hijri year instead of the next year', () => {
    const previous=context.data;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-03-20T12:00:00Z'));
      context.data={...previous,site:'tasik'};api.mockClear();
      render(<Hisab />);
      fireEvent.change(screen.getByLabelText('Waktu pengamatan'),{target:{value:'manual-date'}});
      fireEvent.change(screen.getByLabelText('Tanggal sunset lokal'),{target:{value:'2026-02-17'}});
      fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
      expect(screen.getByText(/Tanggal 1 acuan Umm al-Qura/).textContent).toMatch(/2026-02-18/);
      expect(screen.getByText(/Sunset terjadi sebelum atau tepat saat ijtimak modern/)).toBeTruthy();
      expect(api).toHaveBeenCalledWith('/api/hisab','POST',expect.objectContaining({start:'2026-02-18',observationDate:'2026-02-17'}));
    } finally {context.data=previous;vi.useRealTimers();}
  });

  it('rejects a manual date outside the selected month instead of selecting another Hijri month', () => {
    const previous=context.data; context.data={...previous,site:'tasik'};api.mockClear();context.tell.mockClear();
    try {
      render(<Hisab />);
      fireEvent.change(screen.getByLabelText('Waktu pengamatan'),{target:{value:'manual-date'}});
      fireEvent.change(screen.getByLabelText('Tanggal sunset lokal'),{target:{value:'2026-03-19'}});
      fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
      expect(context.tell).toHaveBeenCalledWith(expect.stringMatching(/Tidak ada tanggal 1 acuan Umm al-Qura/));
      expect(api).not.toHaveBeenCalled();
    } finally {context.data=previous;}
  });

  it('warns that positive hc arithmetic is not a moonset when hc prime is negative', async () => {
    render(<Hisab />);
    fireEvent.change(document.querySelectorAll('.hisab-form-grid select')[1], {target:{value:'custom'}});
    fireEvent.change(screen.getByPlaceholderText('Observatorium…'), {target:{value:'Sampang'}});
    fireEvent.change(screen.getByLabelText('Latitude (−90…90)'), {target:{value:'-7.2'}});
    fireEvent.change(screen.getByLabelText('Longitude (−180…180)'), {target:{value:'113.25'}});
    fireEvent.change(screen.getByLabelText('Elevasi meter'), {target:{value:'5'}});
    fireEvent.change(screen.getByLabelText('Waktu pengamatan'), {target:{value:'manual-date'}});
    fireEvent.change(screen.getByLabelText('Tanggal sunset lokal'), {target:{value:'2013-07-08'}});
    fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
    await screen.findByRole('tab',{name:/^Ad-Durrul Aniq$/i});
    fireEvent.click(screen.getByRole('tab',{name:/^Ad-Durrul Aniq$/i}));
    expect(screen.getByText(/hasil aritmetika; hc′ tidak positif/)).toBeTruthy();
    expect(screen.getByText(/Tidak disimpulkan karena hc′ tidak positif/)).toBeTruthy();
  });

  it('shows unavailable refraction rather than zero well below the horizon', () => {
    const previous=context.data;context.data={...previous,site:'tasik'};
    try {
      render(<Hisab />);
      fireEvent.change(screen.getByLabelText('Waktu pengamatan'),{target:{value:'manual-date'}});
      fireEvent.change(screen.getByLabelText('Tanggal sunset lokal'),{target:{value:'2026-02-16'}});
      fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
      fireEvent.click(screen.getByRole('tab',{name:/^Ad-Durrul Aniq$/i}));
      expect(screen.getByText(/Tidak dihitung: hc ≤ −4,3°/)).toBeTruthy();
    } finally {context.data=previous;}
  });

  it('keeps the result location and time zone when form parameters change', async () => {
    render(<Hisab />);
    fireEvent.click(screen.getByRole('button', { name: /Hitung Sekarang/i }));
    await screen.findByRole('tab', { name: /^Ad-Durrul Aniq$/i });
    const contextLine = document.querySelector('.hisab-result-context');
    const original = contextLine.textContent;
    const originalTimes = document.querySelector('.hisab-time-strip').textContent;
    fireEvent.change(document.querySelectorAll('.hisab-form-grid select')[1], { target: { value: 'biak' } });
    fireEvent.change(document.querySelectorAll('.hisab-form-grid select')[0], { target: { value: '1' } });
    expect(contextLine.textContent).toBe(original);
    expect(document.querySelector('.hisab-time-strip').textContent).toBe(originalTimes);
    expect(original).toMatch(/Tasikmalaya.*WIB/);
  });

  it('rejects empty coordinates instead of treating them as zero', async () => {
    context.tell.mockClear();
    render(<Hisab />);
    fireEvent.change(document.querySelectorAll('.hisab-form-grid select')[1], { target: { value: 'custom' } });
    for(const name of ['Nama lokasi','Wilayah','Latitude (−90…90)','Longitude (−180…180)','Elevasi meter','Zona waktu UTC']) expect(screen.getByLabelText(name)).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Observatorium…'), { target: { value: 'Uji' } });
    fireEvent.click(screen.getByRole('button', { name: /Hitung Sekarang/i }));
    await waitFor(() => expect(context.tell).toHaveBeenCalledWith(expect.stringMatching(/Lengkapi lokasi khusus/)));
    expect(screen.queryByRole('tab', { name: /^Ad-Durrul Aniq$/i })).toBeNull();
  });

  it('explains why comparison hisab rejects negative elevation', async () => {
    context.tell.mockClear();
    render(<Hisab />);
    fireEvent.change(document.querySelectorAll('.hisab-form-grid select')[1], { target: { value: 'custom' } });
    fireEvent.change(screen.getByPlaceholderText('Observatorium…'), {target:{value:'Uji'}});
    fireEvent.change(screen.getByLabelText('Latitude (−90…90)'), {target:{value:'0'}});
    fireEvent.change(screen.getByLabelText('Longitude (−180…180)'), {target:{value:'0'}});
    fireEvent.change(screen.getByLabelText('Elevasi meter'), {target:{value:'-1'}});
    fireEvent.click(screen.getByRole('button',{name:/Hitung Sekarang/i}));
    await waitFor(()=>expect(context.tell).toHaveBeenCalledWith(expect.stringMatching(/elevasi negatif/)));
    expect(screen.queryByRole('tab',{name:/^Ad-Durrul Aniq$/i})).toBeNull();
  });

  it('offers GPS and editable manual coordinates as two location methods', () => {
    render(<Hisab />);
    fireEvent.change(document.querySelectorAll('.hisab-form-grid select')[1], { target: { value: 'custom' } });
    expect(screen.getByRole('button', { name: /Gunakan GPS/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Isi manual/i })).toBeTruthy();
    expect(screen.getByText(/Sumber: input manual/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Informasi lokasi$/i }));
    expect(screen.getByText(/GPS mengisi koordinat perangkat/i)).toBeTruthy();
  });

  it('uses an icon-only mobile location control with coordinates on demand', () => {
    render(<Topbar />);
    const location = screen.getByRole('button', { name: /Informasi lokasi pengamatan/i });
    fireEvent.click(location);
    expect(screen.getByRole('dialog', { name: /Lokasi pengamatan/i })).toBeTruthy();
    expect(screen.getByText(/-7\.40700°/i)).toBeTruthy();
    expect(screen.getByText(/698 m/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tutup informasi lokasi/i }));
    expect(screen.queryByRole('dialog', { name: /Lokasi pengamatan/i })).toBeFalsy();
  });

  it('opens Google login from the account control while signed out', () => {
    context.open.mockClear();
    context.data.account = null;
    render(<Topbar />);
    fireEvent.click(screen.getByRole('button', { name: /Masuk dengan Google/i }));
    expect(context.open).toHaveBeenCalledWith('auth');
  });

  it('shows edit profile and sign-out actions from the header avatar', () => {
    context.data.account = { id: 'member-1', name: 'Aep Falaq', email: 'aep@example.test', avatarUrl: '' };
    context.logout.mockClear();
    render(<Topbar />);
    fireEvent.click(screen.getByRole('button', { name: /Buka menu akun/i }));
    expect(screen.getByRole('menu', { name: /Menu akun/i })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Edit profil/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Keluar/i }));
    expect(context.logout).toHaveBeenCalled();
    context.data.account = null;
  });

  it('offers Google identity in a mobile sheet that can be swiped down', () => {
    context.close.mockClear();
    render(<AuthModal />);
    expect(screen.getByRole('button', { name: /Lanjutkan dengan Google/i })).toBeTruthy();
    expect(screen.getByRole('link', {name:'Kebijakan Privasi'}).getAttribute('href')).toBe('/kebijakan-privasi');
    expect(document.querySelector('input[type="password"]')).toBeFalsy();
    expect(screen.getByText(/tidak pernah meminta kata sandi Google/i)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Cloudflare D1|R2/i);
    context.auth.signInWithGoogle.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Lanjutkan dengan Google/i }));
    expect(context.auth.signInWithGoogle).toHaveBeenCalled();
    const handle = document.querySelector('.modal-drag-handle');
    fireEvent.touchStart(handle, { touches: [{ clientY: 80 }] });
    fireEvent.touchMove(handle, { touches: [{ clientY: 190 }] });
    fireEvent.touchEnd(handle);
    expect(context.close).toHaveBeenCalled();
  });

  it('shows only public profile data and a login action to anonymous visitors', async () => {
    context.route = 'u/aep-saepulloh';
    context.data.account = null;
    api.mockResolvedValueOnce({ name: 'Aep Saepulloh', username: 'aep-saepulloh', org: 'Observatorium', bio: 'Pengamat hilal.', avatarUrl: '', coverTheme: 'orbit', role: 'observer', verification: 'verified', created: '2024-01-01T00:00:00Z', contributions: 4 });
    render(<Profil />);
    expect(await screen.findByText('@aep-saepulloh')).toBeTruthy();
    expect(screen.getByText('Pengamat hilal.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeTruthy();
    expect(screen.queryByText(/Email akun/i)).toBeFalsy();
    expect(document.querySelector('.owner-public-profile')).toBeFalsy();
    expect(document.querySelector('.owner-profile-hero')).toBeFalsy();
    context.route = undefined;
  });

  it('renders a distinct owner public profile with an owner verification badge', async () => {
    context.route = 'u/dev';
    context.data.account = null;
    api.mockResolvedValueOnce({ name: 'Mind Hunter', username: 'dev', org: 'Cigatas', bio: 'Depelovers', avatarUrl: '', coverTheme: 'orbit', role: 'owner', verification: 'none', created: '2026-01-01T00:00:00Z', contributions: 0 });
    render(<Profil />);
    expect(await screen.findByText('Mind Hunter')).toBeTruthy();
    expect(document.querySelector('.owner-public-profile')).toBeTruthy();
    expect(document.querySelector('.owner-profile-hero')).toBeTruthy();
    expect(document.querySelector('.owner-verification-badge')?.textContent).toMatch(/Developers PFI/);
    expect(document.querySelector('.developer-verified')).toBeTruthy();
    expect(document.querySelector('.owner-profile-hero')?.textContent).not.toMatch(/Owner \/ Superuser/);
    expect(document.querySelector('.profile-cover')).toBeFalsy();
    expect(document.querySelector('.profile-stat-strip')?.textContent).toMatch(/Developers PFI/);
    expect(screen.queryByText('Belum')).toBeFalsy();
    context.route = undefined;
  });

  it('renders the professional profile for an authenticated member', () => {
    context.data.account = { id: 'member-1', name: 'Aep Falaq', email: 'aep@example.test', org: 'PFI', bio: '', role: 'observer', verification: 'verified', created: '2026-01-01T00:00:00Z', avatarUrl: 'https://example.test/avatar.jpg' };
    context.data.posts = [{ id: 'own-post', authorId: 'member-1' }, { id: 'other-post', authorId: 'member-2' }];
    context.data.groups = ['group-1', 'group-2'];
    render(<Profil />);
    const profileCover = document.querySelector('.profile-cover');
    expect(profileCover).toBeTruthy();
    expect(profileCover.classList.contains('cover-orbit')).toBe(true);
    expect(document.querySelector('.profile-cover-animation')).toBeTruthy();
    expect(document.querySelector('.profile-cover-wave path')).toBeTruthy();
    expect(document.querySelector('.verified-mark')).toBeTruthy();
    expect(screen.getByText(/Kelengkapan profil/i)).toBeTruthy();
    expect(screen.getByText(/Email akun · privat/i)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: /Tindakan profil/i })).toBeTruthy();
    const summary = screen.getByRole('region', { name: /Ringkasan profil/i });
    expect(summary.textContent).toMatch(/1Kontribusi/);
    expect(summary.textContent).toMatch(/2Lembaga\/grup/);
    expect(summary.textContent).toMatch(/80%Kelengkapan/);
    expect(screen.getByRole('button', { name: /Tampilan & pengaturan Avatar, sampul/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Edit profil Nama, lembaga/i })).toBeFalsy();
    expect(screen.getByRole('button', { name: /Status verifikasi/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tampilan & pengaturan Avatar, sampul/i }));
    expect(screen.getByRole('dialog', { name: /Pengaturan profil/i })).toBeTruthy();
    expect(screen.getByText(/Tampilan profil/i)).toBeTruthy();
    expect(screen.getByText(/^Animasi sampul$/i)).toBeTruthy();
    expect(screen.getByText(/^Ganti avatar$/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Orbit satelit/i }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('switch', { name: /Aktifkan pengingat dalam aplikasi/i })).toBeTruthy();
    expect(screen.getByText(/Identitas Google terhubung/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tutup pengaturan/i }));
    expect(screen.queryByRole('dialog', { name: /Pengaturan profil/i })).toBeFalsy();
    context.data.account = null;
    context.data.posts = [];
    context.data.groups = [];
  });

  it('saves edited public profile fields through the authenticated API', async () => {
    context.data.account = { id: 'member-1', name: 'Aep Falaq', email: 'aep@example.test', org: 'PFI', bio: '', role: 'observer', verification: 'none', created: '2026-01-01T00:00:00Z', avatarUrl: '' };
    api.mockResolvedValueOnce({ avatarUrl: '/api/avatars/member-1?v=1' }).mockResolvedValueOnce({ ...context.data.account, avatarUrl: '/api/avatars/member-1', coverTheme: 'meteors' }).mockResolvedValueOnce({ ...context.data.account, name: 'Aep Falak', bio: 'Pengamat hilal Tasikmalaya', avatarUrl: '/api/avatars/member-1', coverTheme: 'meteors' });
    render(<Profil />);
    fireEvent.click(screen.getByRole('button', { name: /Tampilan & pengaturan Avatar, sampul/i }));
    const avatar = new File(['avatar'], 'avatar.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/Ganti avatar/i), { target: { files: [avatar] } });
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/profile/avatar', 'POST', expect.any(FormData)));
    fireEvent.click(screen.getByRole('button', { name: /Bintang jatuh/i }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/profile', 'PUT', expect.objectContaining({ coverTheme: 'meteors' })));
    fireEvent.click(screen.getByRole('button', { name: /Tutup pengaturan/i }));
    cleanup();
    sessionStorage.setItem('pfi:open-profile-editor', '1');
    render(<Profil />);
    expect(screen.getByRole('dialog', { name: /Ubah informasi publik/i })).toBeTruthy();
    expect(screen.queryByLabelText(/Unggah avatar/i)).toBeFalsy();
    fireEvent.change(screen.getByLabelText(/Nama lengkap/i), { target: { value: 'Aep Falak' } });
    fireEvent.change(screen.getByLabelText(/Tentang Anda/i), { target: { value: 'Pengamat hilal Tasikmalaya' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan perubahan/i }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/profile', 'PUT', expect.objectContaining({ name: 'Aep Falak' })));
    context.data.account = null;
  });

  it('does not draw a qibla bearing at the Kaaba or its antipode', () => {
    render(<KalkulatorLapangan />);
    fireEvent.change(screen.getByLabelText('Lintang'), {target:{value:'21.4225'}});
    fireEvent.change(screen.getByLabelText('Bujur'), {target:{value:'39.8262'}});
    expect(screen.getByRole('status').textContent).toMatch(/tidak terdefinisi/i);
    expect(screen.queryByRole('img', {name:/Kompas arah kiblat/i})).toBeNull();
    fireEvent.change(screen.getByLabelText('Lintang'), {target:{value:'-21.4225'}});
    fireEvent.change(screen.getByLabelText('Bujur'), {target:{value:'-140.1738'}});
    expect(screen.getByRole('status').textContent).toMatch(/tidak terdefinisi/i);
  });

  it('does not show an arbitrary north-referenced qibla bearing at either pole', () => {
    render(<KalkulatorLapangan />);
    for(const lat of ['90','-90']) {
      fireEvent.change(screen.getByLabelText('Lintang'),{target:{value:lat}});
      expect(screen.getByText(/acuan tunggal tepat di kutub geografis/)).toBeTruthy();
      expect(screen.queryByRole('img',{name:/Kompas arah kiblat/i})).toBeNull();
    }
    fireEvent.change(screen.getByLabelText('Lintang'),{target:{value:'89.999'}});
    expect(screen.getByRole('img',{name:/Kompas arah kiblat/i})).toBeTruthy();
  });

  it('describes ongoing eclipse contacts below the horizon without claiming no eclipse', () => {
    const previous=context.data;vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-03-03T08:46:00Z'));
      context.data={...previous,site:'tasik'};
      render(<Astronomi />);
      expect(screen.getByText('Gerhana di bawah ufuk')).toBeTruthy();
      expect(screen.getByText(/Kontak model sedang berlangsung, tetapi pusat benda berada di bawah ufuk/)).toBeTruthy();
      expect(screen.getByText(/Status ufuk memakai pusat benda dan refraksi standar/)).toBeTruthy();
    } finally {context.data=previous;vi.useRealTimers();}
  });

  it('shows RA in hours and omits the moon when it is outside the western field', () => {
    render(<Astronomi />);
    expect(screen.getByLabelText('Waktu lokal').tagName).toBe('SELECT');
    expect(screen.getByLabelText('Lokasi observasi').tagName).toBe('SELECT');
    fireEvent.change(screen.getByLabelText('Tanggal'), {target: {value: '2026-12-21'}});
    expect(screen.getByText('3.33 h')).toBeTruthy();
    expect(screen.queryByRole('img', {name: /Posisi Bulan dalam bidang barat/})).toBeNull();
    expect(screen.getByText(/Bulan di luar bidang atau di bawah ufuk/)).toBeTruthy();
  });

  it('distinguishes eclipse obscured area from magnitude and explains lunar contact estimates', () => {
    render(<Astronomi />);
    expect(screen.getByText(/Luas piringan Matahari tertutup saat puncak lokal/)).toBeTruthy();
    expect(screen.getByText(/Luas piringan Bulan dalam umbra saat puncak global/)).toBeTruthy();
    expect(screen.getByText(/Kontak Bulan diperkirakan simetris/)).toBeTruthy();
    expect(screen.queryByText(/Magnitudo penutupan/)).toBeNull();
  });

  it('shows the model contact phase rather than a before/after-peak guess when live', () => {
    const previous=context.data;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-03-03T11:30:00Z'));
      context.data={...previous,site:'tasik'};
      render(<Astronomi />);
      expect(screen.getByText(/Fase model perkiraan/).textContent).toMatch(/Total/);
      expect(screen.getByText(/LIVE · .*% durasi/)).toBeTruthy();
    } finally { context.data=previous; vi.useRealTimers(); }
  });

  it('follows the main site until a separate simulation site is chosen', () => {
    const previous=context.data;
    try {
      context.data={...previous,site:'tasik'};
      const view=render(<Astronomi />);
      const select=screen.getByLabelText('Lokasi observasi');
      expect(select.value).toBe('tasik');
      expect(screen.getByText('Mengikuti lokasi utama.')).toBeTruthy();
      context.data={...context.data,site:'makassar'};view.rerender(<Astronomi />);
      expect(select.value).toBe('makassar');
      expect(screen.getByLabelText('Waktu lokal').selectedOptions[0].textContent).toContain('WITA');
      fireEvent.change(select,{target:{value:'tasik'}});
      expect(screen.getByText(/Lokasi simulasi dipilih terpisah/)).toBeTruthy();
      context.data={...context.data,site:'biak'};view.rerender(<Astronomi />);
      expect(select.value).toBe('tasik');
      fireEvent.click(screen.getByRole('button',{name:'Ikuti lokasi utama'}));
      expect(select.value).toBe('biak');
      expect(screen.getByLabelText('Waktu lokal').selectedOptions[0].textContent).toContain('WIT');
    } finally { context.data=previous; }
  });

  it('places a western moon at the computed azimuth and altitude', () => {
    render(<Astronomi />);
    fireEvent.change(screen.getByLabelText('Tanggal'), {target: {value: '2026-12-09'}});
    const marker = screen.getByRole('img', {name: /Posisi Bulan dalam bidang barat/});
    expect(parseFloat(marker.style.left)).toBeCloseTo(13.4315, 3);
    expect(parseFloat(marker.style.bottom)).toBeCloseTo(10.3072, 3);
  });

  it('handles an empty astronomy date without fabricating data', () => {
    render(<Astronomi />);
    fireEvent.change(screen.getByLabelText('Tanggal'), {target: {value: ''}});
    expect(screen.getByRole('alert').textContent).toMatch(/tanggal/i);
    expect(screen.getByRole('button', {name: /Perbarui simulasi/}).disabled).toBe(true);
    expect(screen.queryByRole('img', {name: /Posisi Bulan dalam bidang barat/})).toBeNull();
    expect(document.querySelector('.technical-grid b').textContent).toBe('—');
  });

  it('evaluates MABIMS at sunset rather than the freely selected simulation time', () => {
    render(<Astronomi />);
    expect(screen.getByText(/MABIMS.*saat sunset/i)).toBeTruthy();
    expect(screen.getByText(/Kriteria saat sunset/i)).toBeTruthy();
  });

  it.each([
    ['Astronomi', Astronomi, '.page-head h1'],
    ['Komunitas', Komunitas, '.knowledge-intro h1'],
    ['Laporan', Laporan, '.page-head h1'],
  ])('renders the %s page without a runtime crash', (_name, Page, headingSelector) => {
    render(<Page />);
    expect(document.querySelector(headingSelector)).toBeTruthy();
  });
});

describe('Cirebon observation site', () => {
  it('allows selecting the Cirebon preset from mobile and Hisab', () => {
    context.setSite.mockClear();
    const first = render(<Topbar />);
    fireEvent.click(screen.getByRole('button', {name: /Informasi lokasi pengamatan/i}));
    fireEvent.change(screen.getByLabelText('Ganti lokasi'), {target: {value: 'cirebon-baro-gebang'}});
    expect(context.setSite).toHaveBeenCalledWith('cirebon-baro-gebang');
    first.unmount();
    render(<Hisab />);
    fireEvent.change(document.querySelector('#hisab-site'), {target: {value: 'cirebon-baro-gebang'}});
    expect(screen.getByText(/Data BHR Kabupaten Cirebon yang dilaporkan pada 2023/)).toBeTruthy();
  });

  it('offers Baro Gebang and displays its reported source and elevation', () => {
    const previous = context.site;
    context.site = 'cirebon-baro-gebang';
    try {
      render(<Topbar />);
      fireEvent.click(screen.getByRole('button', {name: /Informasi lokasi pengamatan/i}));
      const dialog=screen.getByRole('dialog', {name:/Lokasi pengamatan/i});
      expect(dialog.textContent).toContain('Pantai Baro, Gebang Mekar');
      expect(dialog.textContent).toContain('-6.80627°');
      expect(dialog.textContent).toContain('108.73082°');
      expect(dialog.textContent).toContain('2 m');
      expect(dialog.querySelector('a').getAttribute('href')).toBe('https://repository.syekhnurjati.ac.id/11725/');
      expect(dialog.textContent).toMatch(/verifikasi titik alat dan elevasi/i);
    } finally { context.site = previous; }
  });
});

describe('Header interactions', () => {
  it('dismisses account and notification menus outside or with Escape, and opens reminders', async () => {
    const previous = context.data;
    context.data={...previous,account:{id:'member-actions',name:'Anggota Uji',avatarUrl:''},notify:true};
    context.reminders=[{id:'group-next',title:'Observasi kelompok',kind:'group',date:'2026-11-20'}];
    render(<Topbar/>);
    fireEvent.click(screen.getByRole('button',{name:'Buka menu akun'}));
    expect(screen.getByRole('menu',{name:'Menu akun'})).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu',{name:'Menu akun'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Notifikasi'}));
    expect(screen.getByRole('button',{name:/Observasi kelompok/})).toBeTruthy();
    fireEvent.keyDown(window,{key:'Escape'});
    expect(screen.queryByRole('button',{name:/Observasi kelompok/})).toBeNull();
    context.data=previous;context.reminders=[];
  });
});
