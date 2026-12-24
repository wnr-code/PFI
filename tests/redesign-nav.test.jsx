/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BottomNav } from '../src/components/Shell.jsx';
import { go } from '../src/state.jsx';

const context = {
  page: 'beranda',
  lang: 'id',
  data: { account: null },
  t: (id, en) => context.lang === 'en' ? (en || id) : id,
};

vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));

beforeEach(() => {
  cleanup();
  context.page = 'beranda';
  context.lang = 'id';
  context.data = { account: null };
  vi.clearAllMocks();
});

afterEach(() => cleanup());

describe('Material mobile navigation', () => {
  it('keeps only three primary destinations plus a categorized more menu', () => {
    render(<BottomNav />);
    const nav = screen.getByRole('navigation', { name: 'Navigasi bawah' });
    expect([...nav.querySelectorAll('.bottom-item')].map(item => item.textContent)).toEqual(['Beranda', 'Hisab', 'Komunitas', 'Lainnya']);
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }));
    expect(screen.getByText('Observasi')).toBeTruthy();
    expect(screen.getByText('Referensi & alat')).toBeTruthy();
    expect(screen.getByText('Komunitas & akun')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kalender' }));
    expect(go).toHaveBeenCalledWith('kalender');
  });

  it('opens the more sheet and keeps the existing route action', () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }));
    expect(screen.getByRole('dialog', { name: 'Menu lainnya' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pusat Laporan' }));
    expect(go).toHaveBeenCalledWith('laporan');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes the more sheet with Escape', () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not expose internal tools to guests or observers', () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }));
    expect(screen.queryByRole('button', { name: 'Owner Lembaga' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Moderasi' })).toBeNull();
    cleanup();
    context.data = { account: { id: 'member', role: 'observer' } };
    render(<BottomNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Lainnya' }));
    expect(screen.queryByRole('button', { name: 'Owner Lembaga' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Validasi Lembaga' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Moderasi' })).toBeNull();
  });
});
