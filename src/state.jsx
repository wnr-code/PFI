/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, {
  createContext, useContext, useEffect, useState, useCallback, useRef,
} from 'react';
import {
  authApi, api, offlineStore, offlineGet,
} from './lib/api.js';
import { SITES, agenda } from './lib/astro.js';
import { readBrowserRoute, routePath } from './lib/router.js';
import { upcomingReminders } from './lib/reminders.js';

const C = createContext(null);

const DIRECT_AUTH_ERRORS = {
  google_belum_dikonfigurasi: 'Google login belum dikonfigurasi pada lingkungan ini.',
  google_migration_required: 'Penyimpanan sesi Google belum dimigrasi. Hubungi administrator.',
  callback_tidak_valid: 'Alamat callback Google tidak valid. Hubungi administrator.',
  terlalu_banyak_percobaan: 'Terlalu banyak percobaan login. Coba lagi beberapa saat nanti.',
  google_dibatalkan: 'Login Google dibatalkan.',
  google_code_exchange_failed: 'Google tidak dapat mempertukarkan kode login. Silakan mulai login lagi; jika berlanjut, hubungi administrator.',
  network_error: 'Google tidak dapat dihubungi. Periksa koneksi lalu coba lagi.',
  invalid_response: 'Respons Google tidak valid. Silakan mulai login kembali; jika berlanjut, hubungi administrator.',
  invalid_request: 'Permintaan login Google tidak valid. Silakan mulai login kembali.',
  invalid_client: 'Google menolak konfigurasi Client ID/Secret. Periksa konfigurasi OAuth application dan coba lagi.',
  invalid_grant: 'Kode login Google tidak valid, kedaluwarsa, atau sudah digunakan. Silakan mulai login kembali.',
  unauthorized_client: 'Klien Google tidak diizinkan untuk login. Hubungi administrator.',
  redirect_uri_mismatch: 'Alamat callback Google tidak cocok dengan OAuth client. Hubungi administrator.',
  unsupported_response_type: 'Respons login Google tidak didukung. Silakan mulai login kembali.',
  invalid_scope: 'Cakupan akses login Google tidak valid. Hubungi administrator.',
  server_error: 'Google sedang mengalami gangguan. Silakan coba lagi beberapa saat.',
  temporarily_unavailable: 'Google sementara tidak dapat dihubungi. Silakan coba lagi.',
  parameter_tidak_lengkap: 'Respons login Google tidak lengkap. Silakan coba lagi.',
  browser_tidak_cocok: 'Browser tidak cocok dengan proses login. Silakan mulai dari halaman PFI.',
  sesi_kedaluwarsa: 'Proses login kedaluwarsa. Silakan mulai lagi.',
  identitas_tidak_valid: 'Identitas Google tidak dapat diverifikasi. Silakan coba lagi.',
  akun_email_sudah_terpakai: 'Alamat email sudah digunakan akun lain. Akun tidak digabung otomatis; hubungi administrator untuk pemulihan.',
  akun_google_sudah_terhubung: 'Akun Google ini sudah terhubung dengan akun lain.',
  sesi_google_tidak_valid: 'Sesi Google tidak valid. Silakan mulai login kembali.',
  akun_gagal_dibuat: 'Akun PFI belum dapat dibuat. Silakan coba lagi atau hubungi administrator.',
  sesi_gagal_dibuat: 'Sesi PFI belum dapat dibuat. Silakan coba lagi.',
};

export function usePFI() {
  const ctx = useContext(C);
  if (!ctx) throw new Error('usePFI must be used inside Provider');
  return ctx;
}

const blank = () => ({
  account: null,
  session: null,
  lang: 'id',
  mode: 'pemula',
  site: 'tasik',
  notify: true,
  posts: [],
  groups: [],
  agendas: [],
  calculations: [],
  toast: '',
  ready: false,
  online: true,
});

export function go(path) {
  const value = routePath(path);
  if (location.pathname !== value) {
    history.pushState({}, '', value);
    window.dispatchEvent(new Event('pfi:navigation'));
  } else window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function Provider({ children }) {
  const [data, setData] = useState(blank());
  const [route, setRoute] = useState(() => readBrowserRoute());
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [online, setOnline] = useState(true);
  const [reminderClock, setReminderClock] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setReminderClock(Date.now()), 60000); return () => clearInterval(timer); }, []);
  const refreshSequence = useRef(0);
  const signedOutRequested = useRef(authApi.isExplicitlySignedOut?.() || false);

  const tell = useCallback((msg) => {
    setToast(msg);
    // Diagnostic messages remain longer so their reference can be copied.
    setTimeout(() => setToast(''), /Kode:\s*\S+/.test(msg) ? 12000 : 4000);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const authError = url.searchParams.get('auth_error');
    const signedIn = url.searchParams.has('masuk');
    if (authError) {
      const message = DIRECT_AUTH_ERRORS[authError] || 'Login Google gagal. Silakan coba lagi.';
      const diagnosticCode = /^[a-z0-9_]{1,64}$/.test(authError) ? authError : 'unknown';
      tell(`${message} Kode: ${diagnosticCode}`);
    } else if (signedIn) tell('Login Google berhasil. Profil PFI sedang dimuat.');
    if (authError || signedIn) {
      url.searchParams.delete('auth_error');
      url.searchParams.delete('masuk');
      window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
    }
  }, [tell]);

  const setPreference = useCallback(async (field, value) => {
    let previous;
    setData((current) => { previous = current[field]; return { ...current, [field]: value }; });
    try { await api('/api/preferences', 'PUT', { [field]: value }); }
    catch (error) {
      setData((current) => ({ ...current, [field]: previous }));
      tell(error.message || 'Pengaturan gagal disimpan.');
    }
  }, [tell]);

  const session = useCallback((s) => {
    setData((d) => ({ ...d, account: s?.account ?? null, session: s?.session ?? null, ...(!s ? { groups: [], agendas: [], calculations: [], posts: [] } : {}) }));
  }, []);

  const update = useCallback((patch) => {
    setData((d) => ({ ...d, ...(typeof patch === 'function' ? patch(d) : patch) }));
  }, []);

  const signIn = async (s) => {
    session(s);
    await refresh();
    tell('Selamat datang, ' + (s.account?.name ?? '').split(' ')[0] + '.');
  };

  const logout = async () => {
    // Invalidate in-flight authenticated refreshes and clear private UI first.
    signedOutRequested.current = true;
    refreshSequence.current += 1;
    session(null);
    go('beranda');
    try {
      await authApi.signOut();
      tell('Anda telah keluar.');
    } catch (error) {
      // Keep the UI signed out; the user explicitly requested local logout.
      tell(error?.message || 'Sesi lokal telah dibersihkan.');
    }
  };

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    try {
      const identityResult = await authApi.getIdentitySession();
      if (identityResult?.error) throw identityResult.error;
      const identity = identityResult?.data || { session: null };
      if (identity.session) signedOutRequested.current = false;
      let serverSession;
      // A direct session may briefly precede D1 profile provisioning. Retry
      // without extending the server-side session or trusting browser metadata.
      const retryDelays = identity.session?.direct ? [0, 300, 900] : [0];
      for (const delay of retryDelays) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        if (sequence !== refreshSequence.current) return;
        serverSession = await api('/api/session', 'GET');
        if (serverSession?.account || !identity.session) break;
      }
      if (sequence !== refreshSequence.current) return;
      const account = serverSession?.account || null;
      if (identity.session && !account) {
        throw new Error('Login Google berhasil, tetapi profil akun tidak lengkap. Silakan coba lagi.');
      }
      const prefs = serverSession?.prefs && typeof serverSession.prefs === 'object' ? serverSession.prefs : {};
      setData((d) => ({
        ...d, account, session: identity.session ?? null,
        groups: Array.isArray(serverSession?.groups) ? serverSession.groups : [],
        calculations: Array.isArray(serverSession?.history) ? serverSession.history : [],
        agendas: [],
        lang: ['id', 'en'].includes(prefs.lang) ? prefs.lang : d.lang,
        mode: ['pemula', 'profesional'].includes(prefs.mode) ? prefs.mode : d.mode,
        site: SITES.some((item) => item.id === prefs.site) ? prefs.site : d.site,
        notify: typeof prefs.notify === 'boolean' ? prefs.notify : d.notify,
      }));

      if (serverSession?.account) {
        try {
          const agendas = await api('/api/agendas', 'GET');
          if (sequence === refreshSequence.current) setData((d) => ({ ...d, agendas: Array.isArray(agendas) ? agendas : [] }));
        } catch (error) {
          if (sequence === refreshSequence.current) tell(error.message || 'Agenda kelompok gagal dimuat.');
        }
      }

      // Fetch posts from API (with offline fallback)
      try {
        const posts = await api('/api/posts', 'GET');
        await offlineStore('posts', posts);
        if (sequence === refreshSequence.current) setData((d) => ({ ...d, posts }));
      } catch (e) {
        const cached = await offlineGet('posts');
        if (sequence === refreshSequence.current) setData((d) => ({ ...d, posts: cached || [] }));
      }

      if (sequence === refreshSequence.current) setData((d) => ({ ...d, ready: true }));
    } catch (e) {
      if (sequence !== refreshSequence.current) return;
      setData((d) => ({ ...d, account: null, session: null, groups: [], agendas: [], calculations: [], posts: [], ready: true }));
      tell(e?.message || 'Sesi Google tidak dapat dimuat. Silakan masuk kembali.');
    }
  }, [tell]);

  useEffect(() => {
    let authRefreshTimer;
    const { data: { subscription } } = authApi.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        clearTimeout(authRefreshTimer);
        signedOutRequested.current = true;
        refreshSequence.current += 1;
        session(null);
        return;
      }
      if (signedOutRequested.current && event !== 'INITIAL_SESSION') return;
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        clearTimeout(authRefreshTimer);
        authRefreshTimer = setTimeout(() => refresh(), 0);
      }
    });

    // Online/offline and focus refresh the direct cookie session without
    // extending its server-side 24-hour expiration.
    const refreshDirect = () => {
      if (!signedOutRequested.current) refresh();
    };
    const onOnline = () => { setOnline(true); refreshDirect(); };
    const onOffline = () => setOnline(false);
    const onFocus = () => refreshDirect();
    const onAuthExpired = () => {
      signedOutRequested.current = true;
      refreshSequence.current += 1;
      session(null);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pfi:auth-expired', onAuthExpired);

    // History API routing. Cloudflare and the local server both return
    // index.html for clean application paths, including direct refreshes.
    const onNavigation = () => {
      setRoute(readBrowserRoute());
      setModal(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', onNavigation);
    window.addEventListener('pfi:navigation', onNavigation);

    return () => {
      clearTimeout(authRefreshTimer);
      subscription?.unsubscribe();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pfi:auth-expired', onAuthExpired);
      window.removeEventListener('popstate', onNavigation);
      window.removeEventListener('pfi:navigation', onNavigation);
    };
  }, [refresh, session]);

  const open = (type, extra = {}) => setModal({ type, ...extra });
  const close = () => setModal(null);
  const toggle = (field, value) =>
    update((d) => ({
      [field]: d[field]?.includes(value)
        ? d[field].filter((v) => v !== value)
        : [...d[field], value],
    }));

  const t = (id, en) => (data.lang === 'en' ? (en ?? id) : id);

  const loc = SITES.find((item) => item.id === data.site) || SITES[0];
  const events = agenda(new Date(), loc);
  const reminders = data.account && data.notify ? upcomingReminders(events, data.agendas, reminderClock, loc, data.lang) : [];
  const refreshPosts = refresh;

  const value = {
    data,
    page: route.split('/')[0],
    loc,
    events,
    reminders,
    refreshPosts,
    update,
    toggle,
    route,
    lang: data.lang,
    setLang: (l) => setPreference('lang', l),
    mode: data.mode,
    setMode: (m) => setPreference('mode', m),
    site: data.site,
    setSite: (s) => setPreference('site', s),
    setNotify: (value) => setPreference('notify', value),
    t,
    tell,
    toast,
    ready: data.ready,
    online,
    refresh,
    signIn,
    logout,
    modal,
    open,
    close,
    auth: authApi,
  };

  return (
    <C.Provider value={value}>{children}</C.Provider>
  );
}
