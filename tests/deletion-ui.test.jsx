/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api } from '../src/lib/api.js';

const context = {
  data: {},
  t: (id) => id,
  tell: vi.fn(),
  logout: vi.fn(async () => {}),
  update: vi.fn(),
  setLang: vi.fn(),
  setNotify: vi.fn(),
  open: vi.fn(),
  route: undefined,
};

vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn() }));

import Profil from '../src/pages/Profil.jsx';
import DeletionManager from '../src/components/DeletionManager.jsx';

const member = {
  id: 'member-1', name: 'Anggota Uji', email: 'member@example.test', username: 'anggota-uji',
  org: '', bio: '', role: 'observer', verification: 'none', created: '2026-01-01T00:00:00Z',
  avatarUrl: '', coverTheme: 'orbit', whatsapp: '',
};
const emptyOverview = { users: [], posts: [], comments: [], photos: [], institutions: [], agendas: [] };

beforeEach(() => {
  cleanup(); vi.clearAllMocks(); api.mockReset(); api.mockResolvedValue({ ok: true });
  context.data = { account: { ...member }, posts: [], groups: [], lang: 'id', notify: false };
  context.route = undefined;
});
afterEach(() => cleanup());

describe('permanent deletion confirmation UI', () => {
  it('requires the exact self-delete phrase and signs out only after success', async () => {
    render(<Profil />);
    fireEvent.click(screen.getByRole('button', { name: /Buka pengaturan tampilan/i }));
    fireEvent.click(screen.getByRole('button', { name: /Hapus akun saya/i }));
    const dialog = screen.getByRole('dialog', { name: /Hapus akun saya/i });
    const input = within(dialog).getByLabelText(/Ketik konfirmasi berikut/i);
    const submit = within(dialog).getByRole('button', { name: /Hapus permanen/i });
    expect(submit.disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'HAPUS KONTEN' } });
    expect(submit.disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'HAPUS AKUN SAYA' } });
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/account', 'DELETE', { confirmation: 'HAPUS AKUN SAYA' }));
    await waitFor(() => expect(context.logout).toHaveBeenCalled());
  });

  it('deletes one Owner-selected user with a separate confirmation', async () => {
    context.data.account = { ...member, id: 'owner-1', role: 'owner' };
    api.mockImplementation(async path => path === '/api/deletion/owner'
      ? { ...emptyOverview, users: [{ id: 'target-1', name: 'Target User', username: 'target-user' }] }
      : { ok: true });
    render(<DeletionManager />);
    fireEvent.click(screen.getByRole('button', { name: /Kelola penghapusan/i }));
    const name = await screen.findByText('Target User');
    const row = name.closest('article');
    fireEvent.click(within(row).getByRole('button', { name: 'Hapus' }));
    const dialog = screen.getByRole('dialog', { name: /Hapus akun pengguna/i });
    const input = within(dialog).getByLabelText(/Ketik konfirmasi berikut/i);
    const submit = within(dialog).getByRole('button', { name: /Hapus permanen/i });
    expect(submit.disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'HAPUS AKUN PENGGUNA' } });
    fireEvent.click(submit);
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/users/target-1', 'DELETE', { confirmation: 'HAPUS AKUN PENGGUNA' }));
    expect(api.mock.calls.filter(call => call[1] === 'DELETE')).toHaveLength(1);
  });

  it('deletes one Owner-selected content item without a bulk action', async () => {
    context.data.account = { ...member, id: 'owner-1', role: 'owner' };
    api.mockImplementation(async path => path === '/api/deletion/owner'
      ? { ...emptyOverview, posts: [{ id: 'post-1', title: 'Postingan Satu', author: 'Anggota' }] }
      : { ok: true });
    render(<DeletionManager />);
    fireEvent.click(screen.getByRole('button', { name: /Kelola penghapusan/i }));
    const title = await screen.findByText('Postingan Satu');
    const row = title.closest('article');
    fireEvent.click(within(row).getByRole('button', { name: 'Hapus' }));
    const dialog = screen.getByRole('dialog', { name: /Hapus konten/i });
    fireEvent.change(within(dialog).getByLabelText(/Ketik konfirmasi berikut/i), { target: { value: 'HAPUS KONTEN' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Hapus permanen/i }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/content/posts/post-1', 'DELETE', { confirmation: 'HAPUS KONTEN' }));
    expect(screen.queryByRole('button', { name: /Hapus semua/i })).toBeNull();
  });

  it('does not expose the Owner deletion panel to an ordinary member', () => {
    render(<DeletionManager />);
    expect(screen.queryByRole('button', { name: /Kelola penghapusan/i })).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });
});
