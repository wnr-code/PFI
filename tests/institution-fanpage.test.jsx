/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api } from '../src/lib/api.js';
import { go } from '../src/state.jsx';

const page = {
  id: 'institution-1', slug: 'pesantren-falak', name: 'Pesantren Falak', region: 'Tasikmalaya',
  type: 'pesantren_madrasah', tagline: 'Ruang belajar rukyat', description: 'Deskripsi resmi lembaga.',
  website: 'https://example.org', contact: 'admin@example.org', status: 'active', taglineEn: '',
};
const post = {
  id: 'post-1', type: 'diskusi', author: 'Pesantren Falak', title: 'Panduan resmi',
  body: 'Isi panduan dari lembaga.', city: 'Tasikmalaya', date: '2026-12-18T10:00:00.000Z',
  status: '', likes: 2, liked: false, commentCount: 1,
  comments: [{ id: 'comment-1', text: 'Komentar publik', author: 'Pengamat', date: '2026-12-18T11:00:00.000Z' }],
};
const context = {
  data: { account: null, groups: [], posts: [] }, route: 'lembaga', lang: 'id',
  t: (id, en) => context.lang === 'en' ? (en || id) : id,
  tell: vi.fn(), open: vi.fn(), update: vi.fn(),
};
vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(), offlineStore: vi.fn(async () => {}), offlineGet: vi.fn(async () => undefined) }));

import LembagaFalaq, { LembagaOwner } from '../src/pages/LembagaFalaq.jsx';

beforeEach(() => {
  cleanup(); vi.clearAllMocks();
  context.route = 'lembaga'; context.lang = 'id'; context.data = { account: null, groups: [], posts: [] };
  api.mockImplementation(async (path, method = 'GET', body = null) => {
    if (path === '/api/institution-pages') return { pages: [page] };
    if (path.startsWith('/api/institution-pages/pesantren-falak?')) return { page, posts: [post], nextCursor: null };
    if (path === '/api/institution-pages/pesantren-falak/manage') return { page, owner: false, permissions: ['posts'], posts: [post] };
    if (path === '/api/posts/post-1') return post;
    if (path === '/api/posts/post-1/like') return { ...post, liked: body.liked, likes: body.liked ? 3 : 2 };
    if (path === '/api/posts/post-1/comments') return { ...post, commentCount: 2, comments: [...post.comments, { id: 'comment-2', text: body.text, author: 'Anggota', date: new Date().toISOString() }] };
    throw new Error(`Unexpected API request: ${method} ${path}`);
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('institution fanpage UI', () => {
  it('keeps the directory and official post readable for a guest', async () => {
    render(<LembagaFalaq/>);
    expect(await screen.findByRole('heading', { name: 'Pesantren Falak' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: /Pesantren Falak/ }));
    expect(go).toHaveBeenCalledWith('lembaga/pesantren-falak');

    context.route = 'lembaga/pesantren-falak';
    render(<LembagaFalaq/>);
    expect(await screen.findByText('Isi panduan dari lembaga.')).toBeTruthy();
    expect(screen.getByText('Anda dapat membaca dan membagikan. Masuk untuk menyukai dan berkomentar.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sukai kiriman' }));
    expect(context.open).toHaveBeenCalledWith('auth');
  });

  it('lets a signed-in member like and comment without an owner approval step', async () => {
    context.data.account = { id: 'member', name: 'Anggota', username: 'anggota' };
    context.route = 'lembaga/pesantren-falak';
    render(<LembagaFalaq/>);
    expect(await screen.findByText('Isi panduan dari lembaga.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sukai kiriman' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/like', 'POST', { liked: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Buka komentar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Komentar' });
    fireEvent.change(within(sheet).getByLabelText('Tulis komentar'), { target: { value: 'Komentar anggota' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Kirim komentar' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/comments', 'POST', { text: 'Komentar anggota' }));
    expect(await within(sheet).findByText('Komentar anggota')).toBeTruthy();
  });

  it('shares a fanpage post URL and limits page-admin controls to assigned permissions', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share });
    context.data.account = { id: 'member', name: 'Anggota', username: 'anggota' };
    context.route = 'lembaga/pesantren-falak';
    render(<LembagaFalaq/>);
    expect(await screen.findByText('Isi panduan dari lembaga.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bagikan postingan' }));
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('/lembaga/pesantren-falak/post-1') })));
    fireEvent.click(screen.getByRole('button', { name: 'Kelola' }));
    const manager = await screen.findByRole('dialog', { name: 'Pesantren Falak' });
    expect(within(manager).getByText('Terbitkan konten resmi')).toBeTruthy();
    expect(within(manager).queryByText('Kelola profil fanpage')).toBeNull();
    expect(within(manager).queryByText('Page admin')).toBeNull();
  });

  it('opens comment moderation for a page admin with comments-only permission', async () => {
    context.data.account = { id: 'moderator', name: 'Moderator', role: 'observer' };
    context.route = 'lembaga/pesantren-falak';
    api.mockImplementation(async (path, method = 'GET') => {
      if (path.startsWith('/api/institution-pages/pesantren-falak?')) return { page, posts: [post], nextCursor: null };
      if (path === '/api/institution-pages/pesantren-falak/manage') return {
        page, owner: false, permissions: ['comments'], posts: [post],
        comments: [{ id: 'comment-1', text: 'Komentar publik', author: 'Pengamat', date: post.comments[0].date, postId: post.id, postTitle: post.title }],
      };
      if (path === '/api/institution-pages/pesantren-falak/comments/comment-1' && method === 'DELETE') return { ok: true };
      throw new Error(`Unexpected API request: ${method} ${path}`);
    });
    render(<LembagaFalaq/>);
    expect(await screen.findByText('Isi panduan dari lembaga.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kelola' }));
    const manager = await screen.findByRole('dialog', { name: 'Pesantren Falak' });
    expect(within(manager).getByRole('heading', { name: 'Moderasi komentar' })).toBeTruthy();
    expect(within(manager).getByText('Komentar publik')).toBeTruthy();
    expect(within(manager).queryByText('Terbitkan konten resmi')).toBeNull();
    fireEvent.click(within(manager).getByRole('button', { name: 'Hapus' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/institution-pages/pesantren-falak/comments/comment-1', 'DELETE'));
    expect(await within(manager).findByText('Belum ada komentar.')).toBeTruthy();
  });

  it('shows owner dashboard data but keeps owner access restricted for other roles', async () => {
    context.data.account = { id: 'owner', name: 'Owner', role: 'owner' };
    api.mockImplementation(async (path) => {
      if (path === '/api/institution-owner') return { pages: [{ ...page, managerCount: 1 }], applications: [{ id: 'application-1', institution_name: 'Lembaga Baru', applicant_name: 'Pemohon', applicant_email: 'apply@example.org', status: 'pending' }] };
      throw new Error(`Unexpected API request: ${path}`);
    });
    render(<LembagaOwner/>);
    expect(await screen.findByText('Lembaga Baru')).toBeTruthy();
    expect(screen.getByText('Tinjau pengajuan lembaga')).toBeTruthy();
    cleanup();
    context.data.account = { id: 'member', name: 'Anggota', role: 'observer' };
    render(<LembagaOwner/>);
    expect(screen.getByText('Akses owner terbatas')).toBeTruthy();
  });
});

describe('Institution publication links', () => {
  it('shows the institution source in a dismissible label sheet', async () => {
    context.route='lembaga/pesantren-falak';render(<LembagaFalaq/>);
    expect(await screen.findByText('Isi panduan dari lembaga.')).toBeTruthy();
    const label=screen.getByRole('button',{name:'Rincian kategori: Belum dikategorikan'});
    fireEvent.click(label);
    const sheet=screen.getByRole('dialog',{name:'Rincian publikasi'});
    expect(within(sheet).getByText('Pesantren Falak')).toBeTruthy();
    fireEvent.mouseDown(sheet.parentElement);
    expect(screen.queryByRole('dialog',{name:'Rincian publikasi'})).toBeNull();
    fireEvent.click(screen.getByRole('link',{name:'Pesantren Falak'}));
    expect(go).toHaveBeenCalledWith('lembaga/pesantren-falak');
  });
});
