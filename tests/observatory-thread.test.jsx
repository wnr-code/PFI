/* @vitest-environment happy-dom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { api, offlineGet } from '../src/lib/api.js';
import { shareCommunityPost } from '../src/lib/community-share.js';

const thread = {
  id: 'post-dashboard', type: 'diskusi', author: 'Pengamat Beranda', authorUsername: 'pengamat-beranda',
  title: 'Thread dari Beranda', body: 'Catatan pengamatan dari Dashboard.', city: 'Tasikmalaya',
  date: '2026-12-18T10:00:00.000Z', status: '', likes: 4, liked: false, commentCount: 1,
  comments: [{ id: 'comment-dashboard', text: 'Komentar dari thread Beranda', author: 'Pengamat Komentar', date: '2026-12-18T11:00:00.000Z' }],
};
const context = {
  data: { account: { id: 'user-dashboard', name: 'Penguji Beranda', username: 'penguji-beranda' }, posts: [] },
  lang: 'id', t: (id, en) => context.lang === 'en' ? (en || id) : id,
  tell: vi.fn(), update: vi.fn(), open: vi.fn(),
};

vi.mock('../src/state.jsx', () => ({ usePFI: () => context, go: vi.fn() }));
vi.mock('../src/lib/api.js', () => ({ api: vi.fn(), offlineStore: vi.fn(async () => {}), offlineGet: vi.fn(async () => undefined) }));
vi.mock('../src/lib/community-share.js', () => ({ shareCommunityPost: vi.fn() }));
vi.mock('../src/components/GroupManager.jsx', () => ({ default: () => <div data-testid="group-manager"/> }));

import ObservatoryThreadFeed from '../src/components/ObservatoryThreadFeed.jsx';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
beforeEach(() => {
  cleanup();
  context.lang = 'id';
  context.data = { account: { id: 'user-dashboard', name: 'Penguji Beranda', username: 'penguji-beranda' }, posts: [] };
  vi.clearAllMocks();
  offlineGet.mockResolvedValue(undefined);
  shareCommunityPost.mockResolvedValue({ status: 'copied', url: 'https://example.test/komunitas/post-dashboard' });
  api.mockImplementation(async (path, method = 'GET', body = null) => {
    if (path === '/api/posts' && method === 'GET') return [thread];
    if (path === '/api/posts/post-dashboard' && method === 'GET') return thread;
    if (path === '/api/posts/post-dashboard/like' && method === 'POST') return { ...thread, liked: body.liked, likes: body.liked ? 5 : 4 };
    throw new Error(`Unexpected API request: ${method} ${path}`);
  });
});

describe('Dashboard observation threads', () => {
  it('loads the shared post contract and saves a like without leaving the dashboard', async () => {
    render(<ObservatoryThreadFeed/>);
    expect(await screen.findByText('Thread dari Beranda')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Thread pengamatan' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sukai kiriman' }));
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/posts/post-dashboard/like', 'POST', { liked: true }));
    expect(context.update).toHaveBeenCalledWith({ posts: expect.arrayContaining([expect.objectContaining({ id: 'post-dashboard', liked: true })]) });
  });

  it('uses the offline post cache when the observatory feed is unavailable', async () => {
    api.mockRejectedValue(new Error('Network unavailable'));
    offlineGet.mockResolvedValue([thread]);
    render(<ObservatoryThreadFeed/>);
    expect(await screen.findByText('Thread dari Beranda')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Network unavailable');
  });

  it('opens comments in the shared bottom sheet', async () => {
    render(<ObservatoryThreadFeed/>);
    fireEvent.click(await screen.findByRole('button', { name: 'Buka komentar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Komentar' });
    expect(api).toHaveBeenCalledWith('/api/posts/post-dashboard');
    expect(await within(sheet).findByText('Komentar dari thread Beranda')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Tutup komentar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Komentar' })).toBeNull());
  });

  it('shares the dashboard thread and requires authentication for guests', async () => {
    render(<ObservatoryThreadFeed/>);
    const card = await screen.findByText('Thread dari Beranda');
    expect(card).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bagikan postingan' }));
    await waitFor(() => expect(shareCommunityPost).toHaveBeenCalled());
    expect(context.tell).toHaveBeenCalledWith('Tautan thread disalin.');
    cleanup();
    context.data.account = null;
    render(<ObservatoryThreadFeed/>);
    fireEvent.click(await screen.findByRole('button', { name: 'Sukai kiriman' }));
    expect(context.open).toHaveBeenCalledWith('auth');
    expect(api).not.toHaveBeenCalledWith('/api/posts/post-dashboard/like', 'POST', expect.anything());
  });
});
