/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api } from '../src/lib/api.js';
import { go } from '../src/state.jsx';

const account = {
  id: 'account-1', name: 'Akun Pending', org: 'Cigatas',
  evidence: 'Bukti identitas dan pengalaman observasi.', created: '2026-12-18T10:00:00.000Z',
};
const post = {
  id: 'post-1', title: 'Laporan Pending', author: 'Pengamat', authorUsername: 'pengamat',
  body: 'Laporan rukyat yang menunggu tinjauan.', city: 'Tasikmalaya', date: '2026-12-18T11:00:00.000Z',
};
const context = {
  data: { account: { id: 'owner-id', name: 'Owner', role: 'owner' }, mode: 'pemula', lang: 'id' },
  page: 'beranda', t: (id) => id, tell: vi.fn(), open: vi.fn(), setMode: vi.fn(),
};

vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(), offlineStore: vi.fn(), offlineGet: vi.fn() }));

import Moderasi from '../src/pages/Moderasi.jsx';
import ValidasiLembaga from '../src/pages/ValidasiLembaga.jsx';
import AkunHub from '../src/pages/AkunHub.jsx';
import { Sidebar } from '../src/components/Shell.jsx';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  context.data = { account: { id: 'owner-id', name: 'Owner', role: 'owner' }, mode: 'pemula', lang: 'id' };
  api.mockImplementation(async (path, method = 'GET') => {
    if (path === '/api/moderation') return { accounts: [account], posts: [post] };
    if (path === '/api/moderation/users/account-1' && method === 'POST') return { ok: true };
    if (path === '/api/moderation/posts/post-1' && method === 'POST') return { ok: true };
    if (path === '/api/institution-applications') return { applications: [] };
    throw new Error(`Unexpected API request: ${method} ${path}`);
  });
});

afterEach(() => cleanup());

describe('platform moderation UI', () => {
  it('loads the queue and saves an account verification with a note', async () => {
    render(<Moderasi />);
    const title = await screen.findByText('Akun Pending');
    expect(screen.getByText('Laporan Pending')).toBeTruthy();
    const card = title.closest('article');
    fireEvent.change(within(card).getByRole('textbox'), { target: { value: 'Bukti identitas sudah lengkap.' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Verifikasi' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/moderation/users/account-1', 'POST', {
      decision: 'verified', note: 'Bukti identitas sudah lengkap.',
    }));
    await waitFor(() => expect(screen.queryByText('Akun Pending')).toBeNull());
  });

  it('saves a rukyat revision decision through the existing API', async () => {
    render(<Moderasi />);
    const title = await screen.findByText('Laporan Pending');
    const card = title.closest('article');
    fireEvent.change(within(card).getByRole('textbox'), { target: { value: 'Perlu koordinat dan waktu observasi.' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Minta revisi' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/moderation/posts/post-1', 'POST', {
      decision: 'revision', note: 'Perlu koordinat dan waktu observasi.',
    }));
  });

  it('does not load private moderation data for an ordinary member', () => {
    context.data.account = { id: 'member-id', name: 'Member', role: 'observer' };
    render(<Moderasi />);
    expect(screen.getByText('Akses terbatas')).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it('links institution validation to platform moderation', async () => {
    render(<ValidasiLembaga />);
    fireEvent.click(await screen.findByRole('button', { name: 'Buka moderasi platform' }));
    expect(go).toHaveBeenCalledWith('moderasi');
  });

  it('shows privileged tools only inside an authorized account', () => {
    const { unmount } = render(<AkunHub/>);
    expect(screen.getByRole('button', { name: /Moderasi/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Owner lembaga/ })).toBeTruthy();
    unmount();
    context.data.account = { id: 'member-id', name: 'Member', role: 'observer' };
    render(<AkunHub/>);
    expect(screen.queryByRole('button', { name: /Moderasi/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Owner lembaga/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Validasi lembaga/ })).toBeNull();
  });
});
