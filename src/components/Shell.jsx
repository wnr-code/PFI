/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useEffect, useRef, useState } from 'react';
import { usePFI, go } from '../state.jsx';
import { api } from '../lib/api.js';
import {
  House, Calculator, Orbit, UsersRound, UserRound, MapPinned, Files,
  Bell, CalendarDays, ChevronRight, MapPin, ChevronDown, GraduationCap, FlaskConical,
  ChevronsUpDown, LayoutDashboard, BookOpen, CreditCard, Share2, LogOut, LogIn, Edit3, X, Palette,
  Building2, ShieldCheck,
} from 'lucide-react';
import { SITES, zone } from '../lib/astro.js';
import { routePath } from '../lib/router.js';

export const navMain = [
  ['beranda', 'Beranda', 'Home', House],
  ['jelajah', 'Jelajah', 'Explore', BookOpen],
  ['peta', 'Peta', 'Map', MapPinned],
  ['komunitas', 'Komunitas', 'Community', UsersRound],
  ['akun', 'Profil', 'Profile', UserRound],
];

export const navMore = [
  ['hisab', 'Hisab', 'Hisab', Calculator],
  ['kalender', 'Kalender', 'Calendar', CalendarDays],
  ['astronomi', 'Astronomi', 'Astronomy', Orbit],
  ['kalkulator', 'Kalkulator Falaq', 'Falaq Calculator', Calculator],
  ['kamus', 'Kamus Falaq', 'Falaq Glossary', BookOpen],
  ['laporan', 'Pusat Laporan', 'Report Centre', Files],
  ['lembaga', 'Lembaga Falaq', 'Institution Fanpages', Building2],
  ['pengaturan', 'Pengaturan', 'Settings', Palette],
  ['lembaga-owner', 'Owner Lembaga', 'Institution Owner', ShieldCheck],
  ['validasi-lembaga', 'Validasi Lembaga', 'Institution Validation', ShieldCheck],
  ['moderasi', 'Moderasi', 'Moderation', ShieldCheck],
];

const explorePages = new Set(['hisab','kalender','astronomi','kalkulator','kamus']);
const communityPages = new Set(['laporan','lembaga','ajukan-lembaga']);
const accountPages = new Set(['profil','pengaturan','onboarding','lembaga-owner','validasi-lembaga','moderasi']);
export function primarySection(page) {
  if (explorePages.has(page)) return 'jelajah';
  if (communityPages.has(page)) return 'komunitas';
  if (accountPages.has(page) || page === 'u') return 'akun';
  return page;
}

function Observatory() {
  return (
    <svg
      className="sidebar-art"
      viewBox="0 0 230 150"
      fill="none"
      aria-hidden="true"
    >
      <g stroke="#607290" strokeWidth=".8">
        <path d="M-12 139 18 122 37 125 64 112 94 123 120 119 151 130 178 119 241 136M-8 148 26 131 61 137 94 129 144 140 175 128 233 144" />
        <path d="M102 125v-28h71v29M96 98h82v-5H96zM101 92a36 36 0 0 1 72 0M109 92c0-17 13-32 28-36M129 92c0-18 4-30 8-36M142 92c0-18-3-30-5-36M161 92c0-15-13-32-24-36M103 79h67M109 70h55M122 60h30M136 55v-6m-3 3h6M110 125v-20h9v20m11 2v-24h11v24m11 0v-22h9v22M86 125v-14l13-9M175 109l16 7v14M84 112l15-13m76 7 19 10" />
        <path d="M9 103Q65 26 191 37" strokeDasharray="2 5" />
        <path d="M22 44 43 30 67 39 80 23" opacity=".6" />
      </g>
      <g fill="#b7a17b">
        <circle cx="22" cy="44" r="1.6" />
        <circle cx="43" cy="30" r="1.5" />
        <circle cx="67" cy="39" r="1" />
        <circle cx="80" cy="23" r="1.7" />
        <path d="m178 18 .8 3.2 3 .8-3 .8-.8 3.2-.8-3.2-3-.8 3-.8zM51 68l.7 2.3 2.5 .7-2.5 .7L51 74l-.7-2.3-2.5-.7 2.5-.7z" />
        {[
          [20, 84], [78, 55], [105, 25], [161, 37], [210, 50], [194, 72],
          [14, 25], [92, 11], [200, 95], [59, 91],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r=".7" />
        ))}
      </g>
    </svg>
  );
}

export function Sidebar() {
  const { page, t, data, setMode } = usePFI();
  const [collapsed, setCollapsed] = useState(false);

  const links = (items) =>
    items.map(([id, idname, en, I]) => (
      <a
        href={routePath(id)}
        className={`nav-item ${primarySection(page) === id ? 'active' : ''}`}
        aria-current={primarySection(page) === id ? 'page' : undefined}
        key={id}
        onClick={(event) => { event.preventDefault(); setCollapsed(false); go(id); }}
      >
        <I size={18} />
        <span>{t(idname, en)}</span>
        {page === id && <i className="active-dot" />}
      </a>
    ));

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <a
        className="brand-link"
        href="/beranda"
        aria-label="Platform Falak Indonesia"
        onClick={(event) => { event.preventDefault(); setCollapsed(false); go('beranda'); }}
      >
        <div className="brand">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <path d="M32 13A21 21 0 1 0 45 47A21 21 0 0 1 32 13Z" fill="none" stroke="#d6ae62" strokeWidth="2" />
            <path d="M32 33M32 13" fill="none" stroke="#d6ae62" strokeWidth="2" />
            <path d="M32 33M53 33" fill="none" stroke="#d6ae62" strokeWidth="2" />
          </svg>
          <div>
            <span>Platform Falak Indonesia</span>
            <small>PFI</small>
          </div>
        </div>
      </a>
      <button
        className="collapse-btn"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'Buka menu' : 'Tutup menu'}
      >
        {collapsed ? '›' : '‹'}
      </button>
      <nav aria-label={t('Navigasi utama', 'Main navigation')}>
        <div className="nav-label">{t('MENU UTAMA', 'MAIN MENU')}</div>
        {links(navMain)}
      </nav>
      <div className="side-bottom">
        <Observatory />
        <button
          className="mode-button"
          onClick={() => setMode(data.mode === 'pemula' ? 'profesional' : 'pemula')}
        >
          <span className="mode-icon">
            {data.mode === 'pemula' ? (
              <GraduationCap size={16} />
            ) : (
              <FlaskConical size={16} />
            )}
          </span>
          <span>
            <small>{t('PENGALAMAN', 'EXPERIENCE')}</small>
            <b>
              {data.mode === 'pemula'
                ? t('Mode Pemula', 'Beginner Mode')
                : t('Mode Profesional', 'Professional Mode')}
            </b>
          </span>
          <ChevronsUpDown size={12} />
        </button>
        <div className="side-foot">
          <i />
          {t('Ruang observasi digital', 'Digital observatory')}
          <span>v1.0</span>
        </div>
      </div>
    </aside>
  );
}

export function Topbar() {
  const { page, t, data, site, setSite, setNotify, loc, reminders = [], open, logout } = usePFI();
  const [locationOpen, setLocationOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [activity, setActivity] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const [seen, setSeen] = useState([]);
  const seenKey = data.account?.id ? `pfi:seen-notifications:${data.account.id}` : '';
  useEffect(() => {
    try { setSeen(JSON.parse(localStorage.getItem(seenKey) || '[]')); }
    catch { setSeen([]); }
  }, [seenKey]);
  useEffect(() => {
    if (!data.account?.id || !data.notify) { setActivity([]);setNotificationError('');return undefined; }
    let active = true;
    const load = async () => {
      try {
        const result = await api('/api/notifications');
        if (active) { setActivity(Array.isArray(result) ? result : []);setNotificationError(''); }
      } catch (error) { if (active) setNotificationError(error.message || 'Gagal memuat notifikasi.'); }
    };
    load();
    const timer = window.setInterval(load,60000);
    const focus = () => load();
    window.addEventListener('focus',focus);
    return () => { active = false;window.clearInterval(timer);window.removeEventListener('focus',focus); };
  }, [data.account?.id,data.notify]);
  const markSeen = () => {
    const next = [...new Set([...seen,...activity.map(item=>item.id)])].slice(-200);
    setSeen(next);
    try { localStorage.setItem(seenKey,JSON.stringify(next)); } catch { /* browser storage unavailable */ }
  };

  const menuRef = useRef(null);
  useEffect(() => {
    const outside = event => { if (!menuRef.current?.contains(event.target)) { setLocationOpen(false); setAccountOpen(false); setRemindersOpen(false); } };
    const escape = event => { if (event.key === 'Escape') { setLocationOpen(false); setAccountOpen(false); setRemindersOpen(false); } };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape); };
  }, []);
  useEffect(() => { setLocationOpen(false);setAccountOpen(false);setRemindersOpen(false); }, [page, data.account?.id]);
  const openReminder = item => {
    setRemindersOpen(false);
    if (item.kind === 'group' || item.kind === 'public') {
      go('komunitas');
      window.dispatchEvent(new CustomEvent('pfi:community-section', { detail: 'agenda' }));
    } else go('kalender');
  };
  const openProfileEditor = () => {
    sessionStorage.setItem('pfi:open-profile-editor', '1');
    setAccountOpen(false);
    go('profil');
    window.dispatchEvent(new Event('pfi:open-profile-editor'));
  };
  const entry = [...navMain, ...navMore].find((n) => n[0] === page) || navMain[0];
  const label = page === 'u' ? t('Profil anggota', 'Member profile') : page === 'pengaturan' ? t('Pengaturan', 'Settings') : t(entry[1], entry[2]);
  const selectedSite = SITES.find((item) => item.id === site) || SITES[0];

  return (
    <header className="topbar">
      <div className="crumb">
        <LayoutDashboard size={14} />
        <button onClick={() => go('beranda')}>{t('Ruang Kerja', 'Workspace')}</button>
        <ChevronRight size={12} />
        <div className="crumb-current"><span>PFI / {t('OBSERVATORIUM', 'OBSERVATORY')}</span><strong>{label}</strong></div>
      </div>
      <div className="top-actions" ref={menuRef}>
        <button type="button" className="bell-button theme-settings-link" aria-label={t('Pilihan tema dan Mode Merah', 'Themes and red mode')} title={t('Pilihan tema dan Mode Merah', 'Themes and red mode')} onClick={() => go('pengaturan')}><Palette size={18} aria-hidden="true"/></button>
        <label className="loc-control" aria-label={t('Lokasi pengamatan', 'Observation site')}>
          <MapPin size={14} />
          <select value={site} onChange={(event) => setSite(event.target.value)}>
            {SITES.map((item) => <option key={item.id} value={item.id}>{item.city}</option>)}
          </select>
        </label>
        <div className="mobile-location-control">
          <button type="button" className="bell-button mobile-location-button" aria-label={t('Informasi lokasi pengamatan', 'Observation location information')} aria-expanded={locationOpen} onClick={() => { setAccountOpen(false);setRemindersOpen(false);setLocationOpen(value => !value); }}><MapPin size={18}/></button>
          {locationOpen && <div className="mobile-location-popup" role="dialog" aria-label={t('Lokasi pengamatan', 'Observation location')}><button type="button" className="mobile-location-close" aria-label={t('Tutup informasi lokasi', 'Close location information')} onClick={() => setLocationOpen(false)}><X size={17}/></button><span>{t('LOKASI PENGAMATAN','OBSERVATION LOCATION')}</span><b>{selectedSite.city}</b><small>{selectedSite.region} · {selectedSite.site}</small>{selectedSite.sourceUrl && <small><a href={selectedSite.sourceUrl} target="_blank" rel="noreferrer">{selectedSite.sourceName}</a> · {t('Data laporan, verifikasi sebelum pengamatan.','Reported data; verify before observing.')}</small>}{selectedSite.sourceNote && <small>{t(selectedSite.sourceNote,selectedSite.sourceNoteEn || selectedSite.sourceNote)} {selectedSite.alternateSourceUrl && <a href={selectedSite.alternateSourceUrl} target="_blank" rel="noreferrer">{t('Lihat laporan pembanding','See conflicting report')}</a>}</small>}<dl><div><dt>{t('Koordinat','Coordinates')}</dt><dd>{selectedSite.lat.toFixed(5)}°, {selectedSite.lon.toFixed(5)}°</dd></div><div><dt>{t('Elevasi','Elevation')}</dt><dd>{selectedSite.elev} m</dd></div></dl><label>{t('Ganti lokasi','Change location')}<select value={site} onChange={(event) => { setSite(event.target.value); setLocationOpen(false); }}>{SITES.map((item) => <option key={item.id} value={item.id}>{item.city}</option>)}</select></label></div>}
        </div>
        <button
          className="bell-button help-button"
          aria-label={t('Buka Kamus Falaq', 'Open Falaq glossary')}
          title={t('Kamus Falaq', 'Falaq glossary')}
          onClick={() => go('kamus')}
        >
          <BookOpen size={17}/>
        </button>
        {data.account && <div className="reminder-menu-wrap">
          <button className="bell-button" aria-label={t('Notifikasi', 'Notifications')} aria-expanded={remindersOpen} onClick={() => { setLocationOpen(false);setAccountOpen(false);if (!remindersOpen) markSeen();setRemindersOpen(!remindersOpen); }}>
            <Bell size={17} />{data.notify && (reminders.length > 0 || activity.some(item=>!seen.includes(item.id))) && <i className="bell-dot" />}
          </button>
          {remindersOpen && <section className="reminder-menu" aria-label={t('Daftar notifikasi', 'Notifications')}>
            <div className="reminder-menu-head"><strong>{t('Notifikasi','Notifications')}</strong><button type="button" onClick={()=>setRemindersOpen(false)} aria-label={t('Tutup notifikasi','Close notifications')}><X size={18}/></button></div>
            <small>{t('Aktivitas, agenda dan peristiwa langit saat aplikasi dibuka. Tidak ada push atau email.', 'Activity, events and sky reminders while the app is open. No push or email.')}</small>
            <button type="button" className="reminder-toggle" role="switch" aria-checked={Boolean(data.notify)} onClick={()=>setNotify(!data.notify)}>{data.notify ? t('Notifikasi aktif · nonaktifkan','Notifications on · turn off') : t('Notifikasi nonaktif · aktifkan','Notifications off · turn on')}</button>
            {data.notify && <>
              {notificationError && <p role="alert">{notificationError}</p>}
              {reminders.length === 0 && activity.length === 0 && !notificationError && <p>{t('Belum ada notifikasi.','No notifications yet.')}</p>}
              {(reminders.length > 0 || activity.length > 0) && <ul>
                {reminders.map(item=><li key={item.id}><button type="button" onClick={()=>openReminder(item)}><b>{item.title}</b><small>{item.kind === 'group' ? t('Agenda kelompok hari ini · buka Agenda','Group event today · open Events') : t('Peristiwa langit · buka Kalender','Sky event · open Calendar')}</small></button></li>)}
                {activity.map(item=><li key={item.id}><button type="button" onClick={()=>{setRemindersOpen(false);go(item.path)}}><b>{item.title}</b><small>{item.kind === 'comment' ? `${item.actor} · ${t('komentar pada kiriman Anda','commented on your post')}` : item.kind === 'like' ? `${item.actor} · ${t('mengapresiasi kiriman Anda','appreciated your post')}` : item.kind === 'review' ? item.decision === 'verified' ? t('Penelitian atau rukyat ditelaah','Research or rukyat reviewed') : t('Peninjau meminta revisi','Reviewer requested a revision') : item.kind === 'institution' ? `${item.actor} · ${t('pengumuman resmi lembaga','official institution announcement')}` : t('Kegiatan publik mendatang','Upcoming public event')}</small></button></li>)}
              </ul>}
            </>}
          </section>}
        </div>}
        <div className="account-menu-wrap">
          <button
            className={`account-control ${data.account ? '' : 'signed-out'}`}
            onClick={() => { setLocationOpen(false);setRemindersOpen(false);data.account ? setAccountOpen(value => !value) : open('auth'); }}
            aria-label={data.account ? t('Buka menu akun', 'Open account menu') : t('Masuk dengan Google', 'Sign in with Google')}
            aria-expanded={data.account ? accountOpen : undefined}
          >
            {data.account
              ? data.account.avatarUrl ? <img src={data.account.avatarUrl} alt="" referrerPolicy="no-referrer" /> : <span className="account-initial" aria-hidden="true">{data.account.name?.[0]?.toUpperCase() || '?'}</span>
              : <span className="login-icon"><LogIn size={20} aria-hidden="true" /></span>}
            <b>
              {data.account
                ? data.account.name.split(' ')[0] +
                  (data.account.name.split(' ')[1] ? ' ' + data.account.name.split(' ')[1][0] + '.' : '')
                : t('Masuk', 'Sign in')}
            </b>
            <ChevronDown className="account-chevron" size={12} />
          </button>
          {data.account && accountOpen && <div className="account-popup" role="menu" aria-label={t('Menu akun','Account menu')}>
            <button type="button" role="menuitem" onClick={() => { setAccountOpen(false);go('profil'); }}><UserRound size={18}/><span><b>{t('Lihat profil','View profile')}</b><small>{t('Buka halaman akun Anda','Open your account page')}</small></span></button>
            <button type="button" role="menuitem" onClick={openProfileEditor}><Edit3 size={18}/><span><b>{t('Edit profil','Edit profile')}</b><small>{t('Ubah nama dan informasi profil','Change name and profile information')}</small></span></button>
            <button type="button" role="menuitem" className="danger" onClick={() => { setAccountOpen(false); logout(); }}><LogOut size={18}/><span><b>{t('Keluar','Sign out')}</b><small>{t('Akhiri sesi akun ini','End this account session')}</small></span></button>
          </div>}
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { page, t } = usePFI();
  const selected = primarySection(page);
  return <nav className="bottom-nav" aria-label={t('Navigasi bawah', 'Bottom navigation')}>
    {navMain.map(([id, label, en, Icon]) => <a
      key={id}
      href={routePath(id)}
      className={`bottom-item ${selected === id ? 'active' : ''}`}
      aria-current={selected === id ? 'page' : undefined}
      onClick={(event) => { event.preventDefault(); go(id); }}
    ><Icon size={22}/><span>{t(label,en)}</span></a>)}
  </nav>;
}
