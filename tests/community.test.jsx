/* @vitest-environment happy-dom */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api } from '../src/lib/api.js';
import { go } from '../src/state.jsx';

const feedPosts = [
  {
    id: 'post-1', type: 'diskusi', author: 'Pengamat API', title: 'Diskusi dari API',
    body: 'Isi kiriman yang berasal langsung dari respons API.', city: 'Tasikmalaya',
    date: '2026-12-18T10:00:00.000Z', status: '', likes: 4, liked: false,
    comments: [{ id: 'comment-1', text: 'Komentar API', author: 'Pengamat API', date: '2026-12-18T11:00:00.000Z' }],
    photo: '/api/photos/photo-1',
  },
  {
    id: 'post-2', type: 'ruyat', author: 'Pengamat Lapangan', title: 'Rukyat dari API',
    body: 'Laporan lapangan', city: 'Tasikmalaya', date: '2026-12-18T09:00:00.000Z',
    status: 'verified', latitude: -7.407, longitude: 108.142, observedAt: '2026-12-18T04:00:00+07:00',
    instrument: 'Teleskop API', weather: 'Cerah', visibility: 'Terlihat', likes: 2, liked: false, comments: [],
  },
];
const context = {
  data: { account: { id: 'user-1', name: 'Penguji' }, groups: [], posts: [] },
  route: 'komunitas', lang: 'id', loc: { city: 'Tasikmalaya', lat: -7.407, lon: 108.142, elev: 698, offset: 7 },
  t: (id, en) => context.lang === 'en' ? (en || id) : id,
  tell: vi.fn(), update: vi.fn(), open: vi.fn(),
};

vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(), offlineStore: vi.fn(async () => {}), offlineGet: vi.fn(async () => undefined) }));
vi.mock('../src/components/GroupManager.jsx', () => ({ default: () => <div data-testid="group-manager"/> }));

import Komunitas from '../src/pages/Komunitas.jsx';

beforeEach(() => {
  cleanup();
  context.route = 'komunitas'; context.lang = 'id';
  context.data = { account: { id: 'user-1', name: 'Penguji' }, groups: [], posts: [] };
  vi.clearAllMocks();
  api.mockImplementation(async (path, method = 'GET', body = null) => {
    if (path === '/api/posts' && method === 'GET') return feedPosts;
    if (path === '/api/groups') return [];
    if (path === '/api/posts' && method === 'POST') return { ...body, id: 'new-post', author: 'Penguji', date: new Date().toISOString(), likes: 0, liked: false, comments: [] };
    if (path === '/api/posts/post-1') return feedPosts[0];
    if (path === '/api/posts/post-1/like') return { ...feedPosts[0], liked: body.liked, likes: body.liked ? 5 : 4 };
    if (path === '/api/posts/post-1/comments') return { ...feedPosts[0], comments: [...feedPosts[0].comments, { id: 'comment-2', text: body.text, author: 'Penguji', date: new Date().toISOString() }] };
    throw new Error(`Unexpected API request: ${method} ${path}`);
  });
});

describe('Community API-backed interactions', () => {
  it('renders API photos and observation metadata and creates a Question through the FAB', async () => {
    render(<Komunitas/>);
    expect(await screen.findByText('Diskusi dari API')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Foto laporan rukyat' }).getAttribute('src')).toBe('/api/photos/photo-1');
    expect(screen.getByText('Teleskop API')).toBeTruthy();
    expect(screen.getByText('Terlihat')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Buat kiriman baru' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tanya' }));
    fireEvent.change(within(dialog).getByLabelText('Judul (opsional)'), { target: { value: 'Pertanyaan API' } });
    fireEvent.change(within(dialog).getByLabelText('Apa yang ingin Anda bagikan?'), { target: { value: 'Bagaimana cara verifikasi data ini?' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Kirim pertanyaan' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts', 'POST', expect.objectContaining({ type: 'tanya', title: 'Pertanyaan API' })));
    expect(go).not.toHaveBeenCalled();
  });

  it('loads the detail route and saves likes and comments through the API', async () => {
    context.route = 'komunitas/post-1';
    render(<Komunitas/>);
    expect(await screen.findByText('Isi kiriman yang berasal langsung dari respons API.')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('/api/posts/post-1');

    fireEvent.click(screen.getByRole('button', { name: /4 suka/ }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/like', 'POST', { liked: true }));
    fireEvent.change(screen.getByLabelText('Tulis komentar'), { target: { value: 'Komentar baru dari penguji' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kirim komentar' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-1/comments', 'POST', { text: 'Komentar baru dari penguji' }));
    expect(await screen.findByText('Komentar baru dari penguji')).toBeTruthy();
  });
});
