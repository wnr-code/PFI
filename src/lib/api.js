/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */

const API_BASE = import.meta.env.VITE_API_URL || '';
const LOGOUT_MARKER = 'pfi.explicitly-signed-out';
const CSRF_COOKIE = 'pfi_google_csrf';
const markSignedOut = () => { try { globalThis.localStorage?.setItem(LOGOUT_MARKER, '1'); } catch { /* storage can be blocked */ } };
const clearSignedOutMarker = () => { try { globalThis.localStorage?.removeItem(LOGOUT_MARKER); } catch { /* storage can be blocked */ } };
const wasExplicitlySignedOut = () => { try { return globalThis.localStorage?.getItem(LOGOUT_MARKER) === '1'; } catch { return false; } };
// Remove stale credentials left by the retired identity provider. They are not
// read or used by the direct-Google flow.
const clearLegacyAuthState = () => {
  try {
    globalThis.localStorage?.removeItem('pfi.auth-provider');
    globalThis.localStorage?.removeItem('pfi.google.identity');
    globalThis.localStorage?.removeItem('pfi.google.identity-code-verifier');
  } catch { /* storage can be blocked */ }
};
const readCookie = (name) => {
  if (typeof document === 'undefined') return '';
  for (const part of document.cookie.split(';')) {
    const index = part.indexOf('=');
    if (index !== -1 && part.slice(0, index).trim() === name) {
      try { return decodeURIComponent(part.slice(index + 1).trim()); } catch { return ''; }
    }
  }
  return '';
};
const csrfHeaders = () => {
  const token = readCookie(CSRF_COOKIE);
  return token ? { 'X-PFI-CSRF': token } : {};
};

async function directLogoutRequest() {
  const send = () => fetch(`${API_BASE}/api/auth/google/logout`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-PFI-Request': 'workspace', 'Content-Type': 'application/json', ...csrfHeaders() },
    body: '{}',
  });
  let response = await send();
  // Sessions created before migration 0009 have no CSRF hash. A session-status
  // GET can rotate it safely; only this idempotent logout request is retried.
  if (response.status === 403) {
    try {
      const refreshed = await fetch(`${API_BASE}/api/auth/google/session`, { credentials: 'same-origin' });
      const session = refreshed.ok ? await refreshed.json().catch(() => null) : null;
      if (session?.authenticated) response = await send();
    } catch { /* preserve the original logout error below */ }
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.error || 'Sesi Google langsung gagal dihapus.');
  }
}

export async function api(path, method = 'GET', body = null) {
  // Direct Google is the only identity provider. Cookies are same-origin and
  // every cookie-authenticated mutation carries its session-bound CSRF token.
  const useCookies = !wasExplicitlySignedOut();
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers = { 'X-PFI-Request': 'workspace' };
  if (!isForm) headers['Content-Type'] = 'application/json';
  if (useCookies && !['GET', 'HEAD', 'OPTIONS'].includes(method)) Object.assign(headers, csrfHeaders());
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: useCookies ? 'same-origin' : 'omit',
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : await res.text();
  if (res.status === 401) {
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

export const authApi = {
  signInWithGoogle: async () => {
    // The server is the source of OAuth configuration. A missing Worker/legacy
    // binding is reported by /auth/google/start; no Client ID is needed in the
    // static frontend bundle.
    clearSignedOutMarker();
    clearLegacyAuthState();
    window.location.assign(`${API_BASE}/api/auth/google/start`);
    return { data: {}, error: null };
  },
  signOut: async () => {
    markSignedOut();
    clearLegacyAuthState();
    try {
      await directLogoutRequest();
    } finally {
      // A shared device must not retain application data after explicit logout.
      // This removes IndexedDB only; public orbital and theme settings remain.
      await clearOfflineCache();
    }
  },
  getIdentitySession: async () => {
    if (wasExplicitlySignedOut()) return { data: { session: null }, error: null };
    try {
      const response = await fetch(`${API_BASE}/api/auth/google/session`, { credentials: 'same-origin' });
      if (!response.ok) return { data: { session: null }, error: new Error('Sesi Google langsung tidak dapat dimuat.') };
      const payload = await response.json();
      if (!payload.authenticated) return { data: { session: null }, error: null };
      return { data: { session: { direct: true, expiresAt: payload.expiresAt } }, error: null };
    } catch (error) {
      return { data: { session: null }, error };
    }
  },
  onAuthStateChange: (callback) => {
    queueMicrotask(() => callback('INITIAL_SESSION', null));
    return { data: { subscription: { unsubscribe() {} } } };
  },
  isExplicitlySignedOut: wasExplicitlySignedOut,
};

const DB_NAME = 'pfi_offline';
const DB_VERSION = 3;
// Only explicitly public fields may be kept on a shared device. In particular,
// never persist reviewer notes, account data, preferences, or per-user likes.
const PUBLIC_POST_FIELDS = [
  'id', 'author', 'authorId', 'type', 'title', 'body', 'city', 'date', 'status',
  'latitude', 'longitude', 'observedAt', 'timeZone', 'utcOffsetMinutes', 'weather',
  'instrument', 'visibility', 'elevation', 'accuracyMeters', 'photo', 'photoHash',
  'initial', 'likes', 'commentCount', 'authorUsername', 'authorAvatarUrl',
];
const PUBLIC_COMMENT_FIELDS = ['id', 'text', 'date', 'author', 'authorUsername', 'authorAvatarUrl'];
const pickFields = (source, fields) => {
  const result = {};
  for (const field of fields) {
    const value = source[field];
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) result[field] = value;
  }
  return result;
};
export function publicOfflinePosts(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.type === 'string' && !item.group && (item.type !== 'rukyat' || item.status === 'verified'))
    .map((item) => {
      const safe = pickFields(item, PUBLIC_POST_FIELDS);
      safe.group = '';
      safe.reviewNote = '';
      safe.liked = false;
      if (Array.isArray(item.comments)) {
        safe.comments = item.comments
          .filter((comment) => comment && typeof comment === 'object')
          .map((comment) => pickFields(comment, PUBLIC_COMMENT_FIELDS))
          .filter((comment) => comment.id && typeof comment.text === 'string');
      }
      return safe;
    });
}
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      // Version 3 removes every legacy store, including unsafe version-2
      // payloads. Non-post authenticated data is never part of this cache.
      for (const type of Array.from(db.objectStoreNames)) db.deleteObjectStore(type);
      db.createObjectStore('posts', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      // A blocked upgrade can succeed after fail() has already rejected. Do
      // not leak that late connection or resolve the old Promise twice.
      if (settled) { request.result.close(); return; }
      settled = true;
      resolve(request.result);
    };
    request.onerror = () => fail(request.error);
    request.onblocked = () => fail(new Error('Offline database upgrade is blocked'));
  });
}
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export async function offlineStore(type, items) {
  if (type !== 'posts') return;
  let db;
  try {
    db = await openDB();
    const tx = db.transaction('posts', 'readwrite');
    const store = tx.objectStore('posts');
    store.clear();
    for (const item of publicOfflinePosts(items)) store.put(item);
    await transactionDone(tx);
  } catch (error) { console.warn('Offline store failed:', error.message); }
  finally { db?.close(); }
}
export async function offlineGet(type, id = null) {
  if (type !== 'posts') return id ? undefined : [];
  let db;
  try {
    db = await openDB();
    const tx = db.transaction('posts', 'readonly');
    const request = id ? tx.objectStore('posts').get(id) : tx.objectStore('posts').getAll();
    const result = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return id ? publicOfflinePosts(result ? [result] : [])[0] : publicOfflinePosts(result);
  } catch (error) {
    console.warn('Offline get failed:', error.message);
    return id ? undefined : [];
  } finally { db?.close(); }
}
export async function clearOfflineCache() {
  if (typeof indexedDB === 'undefined') return;
  let db;
  try {
    db = await openDB();
    const stores = Array.from(db.objectStoreNames);
    if (stores.length) {
      const tx = db.transaction(stores, 'readwrite');
      for (const type of stores) tx.objectStore(type).clear();
      await transactionDone(tx);
    }
  } catch (error) { console.warn('Offline cache clearing failed:', error.message); }
  finally { db?.close(); }
}
