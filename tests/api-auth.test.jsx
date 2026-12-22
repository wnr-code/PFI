/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { api, authApi, offlineStore } from '../src/lib/api.js';

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json' },
});

describe('direct Google cookie identity', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    document.cookie = 'pfi_google_csrf=csrf-test; path=/';
    globalThis.fetch = vi.fn(async () => jsonResponse({ ok: true }));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    localStorage.clear();
    document.cookie = 'pfi_google_csrf=; Max-Age=0; path=/';
  });

  it('uses same-origin cookies without an Authorization header', async () => {
    await api('/api/session');
    const [url, options] = globalThis.fetch.mock.calls[0];
    expect(url).toBe('/api/session');
    expect(options.credentials).toBe('same-origin');
    expect(options.headers.Authorization).toBeUndefined();
  });

  it('adds the session-bound CSRF header to cookie-authenticated mutations', async () => {
    await api('/api/preferences', 'PUT', { theme: 'dark' });
    const [, options] = globalThis.fetch.mock.calls[0];
    expect(options.credentials).toBe('same-origin');
    expect(options.headers['X-PFI-CSRF']).toBe('csrf-test');
    expect(options.headers.Authorization).toBeUndefined();
  });

  it('lets the browser set the multipart boundary for photo uploads', async () => {
    const form = new FormData();
    form.append('photo', new Blob(['image']), 'rukyat.jpg');
    await api('/api/posts/report-1/photo', 'POST', form);
    const [, options] = globalThis.fetch.mock.calls[0];
    expect(options.headers['Content-Type']).toBeUndefined();
    expect(options.body).toBe(form);
  });

  it('starts the explicit Google flow and clears stale browser identity state', async () => {
    localStorage.setItem('pfi.auth-provider', 'old-browser-state');
    localStorage.setItem('pfi.google.identity', 'old-browser-state');
    localStorage.setItem('pfi.google.identity-code-verifier', 'old-browser-state');
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    const result = await authApi.signInWithGoogle();
    expect(assign).toHaveBeenCalledWith('/api/auth/google/start');
    expect(result.error).toBeNull();
    expect(localStorage.getItem('pfi.auth-provider')).toBeNull();
    expect(localStorage.getItem('pfi.google.identity')).toBeNull();
    expect(localStorage.getItem('pfi.google.identity-code-verifier')).toBeNull();
    expect(authApi.isExplicitlySignedOut()).toBe(false);
  });

  it('delegates OAuth configuration to the server without a frontend Client ID', async () => {
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    const result = await authApi.signInWithGoogle();
    expect(assign).toHaveBeenCalledWith('/api/auth/google/start');
    expect(result.error).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('refreshes only the direct Google session', async () => {
    globalThis.fetch = vi.fn(async () => jsonResponse({ authenticated: true, expiresAt: 123 }));
    const result = await authApi.getIdentitySession();
    expect(result.data.session).toEqual({ direct: true, expiresAt: 123 });
    expect(globalThis.fetch.mock.calls[0][0]).toBe('/api/auth/google/session');
    expect(globalThis.fetch.mock.calls[0][1].credentials).toBe('same-origin');
  });

  it('does not restore a session after explicit sign-out', async () => {
    globalThis.fetch = vi.fn(async () => jsonResponse({ ok: true }));
    await authApi.signOut();
    expect(authApi.isExplicitlySignedOut()).toBe(true);
    const result = await authApi.getIdentitySession();
    expect(result.data.session).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);

    await api('/api/session');
    const [, options] = globalThis.fetch.mock.calls[1];
    expect(options.credentials).toBe('omit');
    expect(options.headers['X-PFI-CSRF']).toBeUndefined();
  });

  it('keeps the logout tombstone when server revocation fails', async () => {
    globalThis.fetch = vi.fn(async () => jsonResponse({ error: 'network unavailable' }, 503));
    await expect(authApi.signOut()).rejects.toThrow('network unavailable');
    expect(authApi.isExplicitlySignedOut()).toBe(true);

    globalThis.fetch = vi.fn(async () => jsonResponse({ account: null }));
    await api('/api/session');
    expect(globalThis.fetch.mock.calls[0][1].credentials).toBe('omit');
  });

  it('refreshes an old session CSRF token once before retrying logout', async () => {
    let logoutCalls = 0;
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).endsWith('/api/auth/google/session')) {
        document.cookie = 'pfi_google_csrf=csrf-rotated; path=/';
        return jsonResponse({ authenticated: true, expiresAt: 123 });
      }
      if (String(url).endsWith('/api/auth/google/logout')) {
        logoutCalls += 1;
        return logoutCalls === 1
          ? jsonResponse({ error: 'CSRF required' }, 403)
          : jsonResponse({ ok: true });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    await authApi.signOut();
    expect(logoutCalls).toBe(2);
    const logoutOptions = globalThis.fetch.mock.calls.filter(([url]) => String(url).endsWith('/api/auth/google/logout'))[1][1];
    expect(logoutOptions.headers['X-PFI-CSRF']).toBe('csrf-rotated');
  });

  it('broadcasts expiry on a 401 response without attempting another login', async () => {
    const expired = vi.fn();
    window.addEventListener('pfi:auth-expired', expired, { once: true });
    globalThis.fetch = vi.fn(async () => jsonResponse({ error: 'expired' }, 401));
    await expect(api('/api/preferences', 'PUT', { theme: 'dark' })).rejects.toMatchObject({ code: 'AUTH_SESSION_EXPIRED' });
    expect(expired).toHaveBeenCalledOnce();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it('surfaces a Cloudflare API error', async () => {
    globalThis.fetch = vi.fn(async () => jsonResponse({ error: 'Data D1 tidak tersedia.' }, 503));
    await expect(api('/api/posts')).rejects.toThrow('Data D1 tidak tersedia.');
  });
});

describe('offline privacy', () => {
  beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });

  it('removes the old posts store when upgrading from the unsafe cache', async () => {
    const request = indexedDB.open('pfi_offline', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('posts', { keyPath: 'id' });
    const db = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const tx = db.transaction('posts', 'readwrite');
    tx.objectStore('posts').put({ id: 'legacy-private', type: 'rukyat', status: 'pending' });
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = reject; });
    db.close();
    const { offlineGet } = await import('../src/lib/api.js');
    expect(await offlineGet('posts')).toEqual([]);
  });

  it('stores only public posts and strips private review information', async () => {
    const { publicOfflinePosts } = await import('../src/lib/api.js');
    const posts = publicOfflinePosts([
      { id: 'public', type: 'diskusi', group: '', reviewNote: 'private', liked: true },
      { id: 'pending', type: 'rukyat', status: 'pending' },
      { id: 'group', type: 'diskusi', group: 'private-group' },
      { id: 'verified', type: 'rukyat', status: 'verified', group: '' },
    ]);
    expect(posts.map((p) => p.id)).toEqual(['public', 'verified']);
    expect(posts[0].reviewNote).toBe('');
    expect(posts[0].liked).toBe(false);
  });

  it('allowlists public fields and never serializes arbitrary response metadata', async () => {
    const { publicOfflinePosts } = await import('../src/lib/api.js');
    const [post] = publicOfflinePosts([{
      id: 'public', type: 'diskusi', status: 'verified', body: 'PUBLIC', commentCount: 1,
      authorUsername: 'observer', authorAvatarUrl: 'https://example.test/observer.jpg',
      weather: { email: 'private@example.test' },
      authorId: 'private-account-id', email: 'private@example.test',
      preferences: { theme: 'private' }, sessionToken: 'private-session',
      reviewNote: 'private review', liked: true,
      comments: [
        { id: 'public-comment', text: 'public comment', date: '2026-01-01', author: 'Observer', authorUsername: 'observer', authorAvatarUrl: 'https://example.test/observer.jpg', userId: 'private-user', email: 'private@example.test' },
        { id: 'invalid-comment', author: 'Missing text', userId: 'private-user' },
      ],
    }]);
    expect(post.email).toBeUndefined();
    expect(post.preferences).toBeUndefined();
    expect(post.sessionToken).toBeUndefined();
    expect(post.weather).toBeUndefined();
    expect(post.reviewNote).toBe('');
    expect(post.liked).toBe(false);
    expect(post.authorUsername).toBe('observer');
    expect(post.authorAvatarUrl).toBe('https://example.test/observer.jpg');
    expect(post.commentCount).toBe(1);
    expect(post.comments).toEqual([{ id: 'public-comment', text: 'public comment', date: '2026-01-01', author: 'Observer', authorUsername: 'observer', authorAvatarUrl: 'https://example.test/observer.jpg' }]);
    expect(Object.keys(post).some((key) => /token|email|secret|preferences|userId/i.test(key))).toBe(false);
  });

  it('closes a late IndexedDB connection after a blocked upgrade', async () => {
    const request = {};
    const close = vi.fn();
    vi.spyOn(indexedDB, 'open').mockReturnValue(request);
    const storing = offlineStore('posts', []);
    request.onblocked();
    request.result = { close };
    request.onsuccess();
    await storing;
    expect(close).toHaveBeenCalled();
  });

  it('replaces the offline cache without leaving previous private records', async () => {
    const { offlineStore, offlineGet } = await import('../src/lib/api.js');
    await offlineStore('posts', [{ id: 'old', type: 'diskusi' }]);
    await offlineStore('posts', [{ id: 'new', type: 'rukyat', status: 'verified' }, { id: 'private', group: 'x', type: 'diskusi' }]);
    expect((await offlineGet('posts')).map((p) => p.id)).toEqual(['new']);
  });

  it('removes legacy non-post stores and refuses to write private cache data', async () => {
    const request = indexedDB.open('pfi_offline', 2);
    request.onupgradeneeded = () => {
      for (const type of ['posts', 'calculations', 'agendas', 'groups']) {
        request.result.createObjectStore(type, { keyPath: 'id' });
      }
    };
    const legacy = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const legacyTx = legacy.transaction(['posts', 'calculations'], 'readwrite');
    legacyTx.objectStore('posts').put({ id: 'legacy-post', type: 'diskusi' });
    legacyTx.objectStore('calculations').put({ id: 'private-calculation', email: 'private@example.test' });
    await new Promise((resolve, reject) => { legacyTx.oncomplete = resolve; legacyTx.onerror = reject; });
    legacy.close();

    const { offlineGet, offlineStore } = await import('../src/lib/api.js');
    expect(await offlineGet('posts')).toEqual([]);
    await offlineStore('calculations', [{ id: 'private-new', email: 'private@example.test' }]);
    expect(await offlineGet('calculations')).toEqual([]);

    const current = await new Promise((resolve, reject) => {
      const open = indexedDB.open('pfi_offline');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    expect(Array.from(current.objectStoreNames)).toEqual(['posts']);
    current.close();
  });

  it('clears offline application data on explicit logout but preserves public local settings', async () => {
    const { offlineStore, offlineGet } = await import('../src/lib/api.js');
    localStorage.clear();
    localStorage.setItem('pfi.iss-public-cache', 'keep-public-orbital-data');
    await offlineStore('posts', [{ id: 'cached', type: 'diskusi', body: 'Public' }]);
    globalThis.fetch = vi.fn(async () => jsonResponse({ ok: true }));
    await authApi.signOut();
    expect(await offlineGet('posts')).toEqual([]);
    expect(localStorage.getItem('pfi.iss-public-cache')).toBe('keep-public-orbital-data');
    localStorage.clear();
  });
});
