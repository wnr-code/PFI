/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const harness = vi.hoisted(() => ({ context: {}, go: vi.fn(), open: vi.fn() }));
vi.mock('../src/state.jsx', () => ({ usePFI: () => harness.context, go: harness.go }));
vi.mock('../src/components/Shell.jsx', () => ({
  Sidebar: () => <div />, Topbar: () => <div />, BottomNav: () => <div />,
}));
vi.mock('../src/components/AuthModal.jsx', () => ({ AuthModal: () => <div /> }));
vi.mock('../src/pages/Dashboard.jsx', () => ({ default: () => <div>Dashboard route</div> }));
vi.mock('../src/pages/Komunitas.jsx', () => ({ default: () => <div>Community route</div> }));
vi.mock('../src/pages/Hisab.jsx', () => ({ default: () => <div>Hisab calculator</div> }));
vi.mock('../src/pages/KalkulatorLapangan.jsx', () => ({ default: () => <div>Field calculator</div> }));
vi.mock('../src/pages/Profil.jsx', () => ({ default: () => <div>Private profile route</div> }));
vi.mock('../src/pages/Onboarding.jsx', () => ({ default: () => <div>Onboarding route</div> }));

import App from '../src/App.jsx';

beforeEach(() => {
  harness.context = {
    page: 'komunitas', route: 'komunitas/post-1', modal: null, toast: '', ready: true,
    data: { account: null }, open: harness.open, t: (id) => id,
  };
  harness.go.mockReset(); harness.open.mockReset();
});
afterEach(() => cleanup());

describe('public Community application routes', () => {
  it('keeps a community detail deep link readable by an anonymous visitor', () => {
    render(<App />);
    expect(screen.getByText('Community route')).toBeTruthy();
    expect(harness.go).not.toHaveBeenCalled();
  });

  it('keeps the public member profile route outside the private profile guard', () => {
    harness.context.page = 'u';
    harness.context.route = 'u/pengamat';
    render(<App />);
    expect(screen.getByText('Private profile route')).toBeTruthy();
    expect(harness.go).not.toHaveBeenCalled();
  });

  it.each([['hisab', 'Hisab calculator'], ['kalkulator', 'Field calculator']])('guards %s calculations but retains public sources', (page, label) => {
    harness.context.page = page;
    const view = render(<App />);
    expect(screen.queryByText(label)).toBeNull();
    expect(screen.getByRole('link', { name: /Baca sumber dan batasan/ }).getAttribute('href')).toMatch(/^\/sumber$/);
    fireEvent.click(screen.getByRole('button', { name: 'Masuk untuk menghitung' }));
    expect(harness.open).toHaveBeenCalledWith('auth');
    view.unmount();
    harness.context.data = { account: { id: 'member' } };
    render(<App />);
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('serves the public source library without a calculation account', () => {
    harness.context.page = 'sumber'; harness.context.data = { account: null };
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Sumber & metode Hisab' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Buka kitab PDF di PFI/ }).getAttribute('href')).toBe('/referensi/terjemah-ad-durrul-aniq.pdf');
  });

  it.each(['profil', 'onboarding'])('still guards the %s route for anonymous visitors', async (page) => {
    harness.context.page = page;
    render(<App />);
    expect(screen.getByText('Dashboard route')).toBeTruthy();
    await waitFor(() => expect(harness.go).toHaveBeenCalledWith('beranda'));
  });
});
