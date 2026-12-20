/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import { clearPersistedIdentity, initializeIdentity, supabase } from './supabase.js';

const API_BASE = import.meta.env.VITE_API_URL || '';
const LOGOUT_MARKER = 'pfi.explicitly-signed-out';
const markSignedOut = () => { try { globalThis.localStorage?.setItem(LOGOUT_MARKER, '1'); } catch { /* storage can be blocked */ } };
const clearSignedOutMarker = () => { try { globalThis.localStorage?.removeItem(LOGOUT_MARKER); } catch { /* storage can be blocked */ } };
const wasExplicitlySignedOut = () => { try { return globalThis.localStorage?.getItem(LOGOUT_MARKER) === '1'; } catch { return false; } };

async function accessToken() {
  // Every authenticated API call must wait for a possible PKCE callback.
  // This also protects calls made outside the initial Provider refresh.
  await initializeIdentity();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

export async function api(path, method = 'GET', body = null, identityToken = undefined) {
  // `undefined` means resolve the current session. Explicit `null` means an
  // anonymous request and must never fall back to a token being signed out.
  const token = identityToken === undefined ? await accessToken() : identityToken;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = { 'X-PFI-Request': 'workspace' };
  if (!isForm) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    // PFI authentication is bearer-only. Explicitly omit cookies so a stale
    // browser credential can never influence which application account loads.
    credentials: 'omit',
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : await res.text();
  if (res.status === 401) {
    // Expired/revoked bearer tokens must immediately clear the persisted
    // identity session so every part of the UI returns to signed-out state.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => null);
    clearPersistedIdentity();
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pfi:auth-expired'));
    const error = new Error('Sesi Google berakhir. Silakan masuk kembali.');
    error.code = 'AUTH_SESSION_EXPIRED';
    throw error;
  }
  if (!res.ok) {
    const message = payload?.error || payload?.message || `Permintaan gagal (${res.status})`;
    const detail = payload?.detail ? ` ${payload.detail}` : '';
    const reference = payload?.requestId ? ` Kode: ${payload.code || 'ERROR'} · Referensi: ${payload.requestId}` : '';
    throw new Error(`${message}${detail}${reference}`);
  }
  return payload;
}

// Supabase handles Google identity only. The Cloudflare API validates the Bearer token.
export const authApi = {
  signInWithGoogle: () => {
    // A deliberate new login supersedes the logout tombstone before OAuth
    // redirects away from the application.
    clearSignedOutMarker();
    return supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
        // Never silently reuse the Google account left active in the browser.
        // The person signing in must deliberately choose the intended identity.
        queryParams: { prompt: 'select_account' },
      },
    });
  },
  signOut: async () => {
    // Write the tombstone before awaiting Supabase. It blocks stale auth events
    // and reload restoration even if sign-out is delayed or interrupted.
    markSignedOut();
    let signOutError = null;
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      signOutError = error;
    } finally {
      // Guarantee that reload cannot restore a session after explicit logout.
      clearPersistedIdentity();
    }
    // Missing session means the desired signed-out state is already reached.
    if (signOutError && signOutError.name !== 'AuthSessionMissingError') throw signOutError;
  },
  getIdentitySession: async () => {
    await initializeIdentity();
    if (wasExplicitlySignedOut()) {
      clearPersistedIdentity();
      return { data: { session: null }, error: null };
    }
    return supabase.auth.getSession();
  },
  onAuthStateChange: (callback) => supabase.auth.onAuthStateChange(callback),
  isExplicitlySignedOut: wasExplicitlySignedOut,
};

const DB_NAME = 'pfi_offline';
const DB_VERSION = 2;
// Only public posts may be kept on a shared device; never persist review notes or per-user likes.
export function publicOfflinePosts(items) {
  return (Array.isArray(items) ? items : []).filter((item) => item && !item.group && (item.type !== 'rukyat' || item.status === 'verified')).map(({ reviewNote, liked, ...item }) => ({ ...item, reviewNote: '', liked: false }));
}
function openDB() { return new Promise((resolve, reject) => { const request = indexedDB.open(DB_NAME, DB_VERSION); request.onupgradeneeded = (event) => { const db = event.target.result; if (event.oldVersion < 2 && db.objectStoreNames.contains('posts')) db.deleteObjectStore('posts'); for (const type of ['posts', 'calculations', 'agendas', 'groups']) if (!db.objectStoreNames.contains(type)) db.createObjectStore(type, { keyPath: 'id' }); }; request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); }
function transactionDone(tx) { return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); }); }
export async function offlineStore(type, items) { try { const db = await openDB(); const tx = db.transaction(type, 'readwrite'); const store = tx.objectStore(type); if (type === 'posts') { store.clear(); items = publicOfflinePosts(items); } for (const item of items) store.put(item); await transactionDone(tx); db.close(); } catch (error) { console.warn('Offline store failed:', error.message); } }
export async function offlineGet(type, id = null) { try { const db = await openDB(); const tx = db.transaction(type, 'readonly'); const request = id ? tx.objectStore(type).get(id) : tx.objectStore(type).getAll(); const result = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); db.close(); return type === 'posts' ? (id ? publicOfflinePosts(result ? [result] : [])[0] : publicOfflinePosts(result)) : result; } catch (error) { console.warn('Offline get failed:', error.message); return id ? undefined : []; } }
