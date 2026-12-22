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
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const authHarness = vi.hoisted(() => ({ callback: null }));

vi.mock('../src/lib/api.js', () => ({
  authApi: {
    getIdentitySession: vi.fn(async () => ({ data: { session: null } })),
    onAuthStateChange: vi.fn((callback) => {
      authHarness.callback = callback;
      queueMicrotask(() => callback('INITIAL_SESSION', null));
      return { data: { subscription: { unsubscribe() {} } } };
    }),
    signOut: vi.fn(async () => {}),
    isExplicitlySignedOut: vi.fn(() => false),
  },
  api: vi.fn(async (path) => path === '/api/session' ? { account: null } : []),
  offlineStore: vi.fn(),
  offlineGet: vi.fn(async () => []),
}));

import { Provider, usePFI } from '../src/state.jsx';
import { api, authApi } from '../src/lib/api.js';

function Status() { const { ready, loc, events, data, logout } = usePFI(); return <><div>{ready ? 'ready' : 'loading'}|{loc.city}|{events.length}|{data.account?.email || 'anonymous'}</div><button onClick={logout}>logout</button></>; }
function ToastStatus() { const { toast } = usePFI(); return <div data-testid="toast">{toast}</div>; }

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
  authApi.getIdentitySession.mockResolvedValue({ data: { session: null } });
  authApi.isExplicitlySignedOut.mockReturnValue(false);
});

describe('PFI provider lifecycle', () => {
  it('moves from loading to ready after Cloudflare session initialization', async () => {
    window.scrollTo = vi.fn();
    render(<Provider><Status /></Provider>);
    await waitFor(() => expect(screen.getByText(/^ready\|Tasikmalaya\|.*\|anonymous$/)).toBeTruthy());
  });

  it('loads member groups and agendas and clears them on logout', async () => {
    function MemberData() { const { data, logout } = usePFI(); return <><div data-testid="member-data">{data.groups.join(',')}|{data.agendas.map((a) => a.title).join(',')}</div><button onClick={logout}>logout</button></>; }
    window.scrollTo = vi.fn();
    authApi.getIdentitySession.mockResolvedValueOnce({ data: { session: { direct: true, expiresAt: 123 } } });
    api.mockImplementation(async (path) => path === '/api/session'
      ? { account: { id: 'member', name: 'Member', email: 'member@example.com' }, groups: ['g1'], history: [] }
      : path === '/api/agendas' ? [{ title: 'Rukyat bersama' }] : []);
    render(<Provider><MemberData /></Provider>);
    await waitFor(() => expect(screen.getByTestId('member-data').textContent).toBe('g1|Rukyat bersama'));
    fireEvent.click(screen.getByText('logout'));
    expect(screen.getByTestId('member-data').textContent).toBe('|');
  });

  it('shows the PFI account after a direct Google session is established', async () => {
    window.scrollTo = vi.fn();
    authApi.getIdentitySession.mockResolvedValueOnce({ data: { session: { direct: true, expiresAt: 123 } } });
    api.mockImplementation(async (path) => path === '/api/session'
      ? { account: { id: 'google-user-1', name: 'Pengamat PFI', email: 'pengamat@example.com' }, prefs: {} }
      : []);
    render(<Provider><Status /></Provider>);
    await waitFor(() => expect(screen.getByText(/^ready\|Tasikmalaya\|.*\|pengamat@example\.com$/)).toBeTruthy());
  });

  it('does not let a delayed signed-in event restore the account after logout', async () => {
    window.scrollTo = vi.fn();
    authApi.getIdentitySession.mockResolvedValueOnce({ data: { session: { direct: true } } });
    api.mockImplementation(async (path) => path === '/api/session'
      ? { account: { id: 'google-user-3', name: 'Akun Keluar', email: 'keluar@example.com' }, prefs: {} }
      : []);
    render(<Provider><Status /></Provider>);
    await waitFor(() => expect(screen.getByText(/keluar@example\.com$/)).toBeTruthy());
    fireEvent.click(screen.getByText('logout'));
    await waitFor(() => expect(screen.getByText(/anonymous$/)).toBeTruthy());
    authApi.getIdentitySession.mockResolvedValue({ data: { session: { direct: true } } });
    await act(async () => authHarness.callback('SIGNED_IN', { direct: true }));
    expect(screen.getByText(/anonymous$/)).toBeTruthy();
  });

  it('does not invent a browser identity when the D1 profile is unavailable', async () => {
    window.scrollTo = vi.fn();
    authApi.getIdentitySession.mockResolvedValueOnce({ data: { session: { direct: true } } });
    api.mockImplementation(async (path) => path === '/api/session' ? { account: null, prefs: {} } : []);
    render(<Provider><Status /></Provider>);
    await waitFor(() => expect(screen.getByText(/^ready\|Tasikmalaya\|.*\|anonymous$/)).toBeTruthy(), { timeout: 2500 });
  });

  it('retries a temporarily unavailable profile without discarding Google login', async () => {
    window.scrollTo = vi.fn();
    authApi.getIdentitySession.mockResolvedValueOnce({ data: { session: { direct: true } } });
    let sessionRequests = 0;
    api.mockImplementation(async (path) => {
      if (path !== '/api/session') return [];
      sessionRequests += 1;
      if (sessionRequests < 3) return { account: null };
      return { account: { id: 'google-user-2', name: 'Pengamat Baru', email: 'baru@example.com' }, prefs: {} };
    });
    render(<Provider><Status /></Provider>);
    await waitFor(
      () => expect(screen.getByText(/^ready\|Tasikmalaya\|.*\|baru@example\.com$/)).toBeTruthy(),
      { timeout: 2500 }
    );
    expect(sessionRequests).toBe(3);
  });

  it('shows a safe diagnostic code for Google auth failures', async () => {
    window.history.replaceState({}, '', '/?auth_error=network_error');
    render(<Provider><ToastStatus /></Provider>);
    await waitFor(() => expect(screen.getByTestId('toast').textContent).toContain('Kode: network_error'));
    expect(new URL(window.location.href).searchParams.has('auth_error')).toBe(false);
  });
});
