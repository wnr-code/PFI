/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useEffect, useState } from 'react';
import { usePFI, go } from '../state.jsx';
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
  ['hisab', 'Hisab', 'Hisab', Calculator],
  ['kalender', 'Kalender', 'Calendar', CalendarDays],
  ['astronomi', 'Astronomi', 'Astronomy', Orbit],
  ['peta', 'Peta', 'Map', MapPinned],
  ['komunitas', 'Komunitas', 'Community', UsersRound],
  ['lembaga', 'Lembaga Falaq', 'Institution Fanpages', Building2],
];

export const navMore = [
  ['peta', 'Peta Rukyat', 'Observation Map', MapPinned],
  ['laporan', 'Pusat Laporan', 'Report Centre', Files],
  ['kamus', 'Kamus Falaq', 'Falaq Glossary', BookOpen],
  ['kalkulator', 'Kalkulator Falaq', 'Falaq Calculator', Calculator],
  ['lembaga-owner', 'Owner Lembaga', 'Institution Owner', ShieldCheck],
  ['validasi-lembaga', 'Validasi Lembaga', 'Institution Validation', ShieldCheck],
  ['moderasi', 'Moderasi', 'Moderation', ShieldCheck],
];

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
        className={`nav-item ${page === id ? 'active' : ''}`}
        aria-current={page === id ? 'page' : undefined}
        key={id}
        onClick={(event) => { event.preventDefault(); setCollapsed(false); go(id); }}
      >
        <I size={18} />
        <span>{t(idname, en)}</span>
        {page === id && <i className="active-dot" />}
      </a>
    ));

  const internalLinks = navMore
    .filter(([id]) => ['lembaga-owner', 'validasi-lembaga', 'moderasi'].includes(id))
    .filter(([id]) => {
      const role = data.account?.role;
      if (id === 'lembaga-owner') return role === 'owner';
      return ['reviewer', 'admin', 'owner'].includes(role);
    });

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
        {internalLinks.length > 0 && <div className="nav-label">{t('ALAT INTERNAL', 'INTERNAL TOOLS')}</div>}
        {links(internalLinks)}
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
  const { page, t, data, site, setSite, loc, reminders = [], open, logout } = usePFI();
  const [locationOpen, setLocationOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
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
      <div className="top-actions">
        <button type="button" className="bell-button theme-settings-link" aria-label={t('Pilihan tema dan Mode Merah', 'Themes and red mode')} title={t('Pilihan tema dan Mode Merah', 'Themes and red mode')} onClick={() => go('pengaturan')}><Palette size={18} aria-hidden="true"/></button>
        <label className="loc-control" aria-label={t('Lokasi pengamatan', 'Observation site')}>
          <MapPin size={14} />
          <select value={site} onChange={(event) => setSite(event.target.value)}>
            {SITES.map((item) => <option key={item.id} value={item.id}>{item.city}</option>)}
          </select>
        </label>
        <div className="mobile-location-control">
          <button type="button" className="bell-button mobile-location-button" aria-label={t('Informasi lokasi pengamatan', 'Observation location information')} aria-expanded={locationOpen} onClick={() => setLocationOpen(value => !value)}><MapPin size={18}/></button>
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
          <button className="bell-button" aria-label={t('Pengingat agenda', 'Event reminders')} aria-expanded={remindersOpen} onClick={() => setRemindersOpen(!remindersOpen)}>
            <Bell size={17} />{reminders.length > 0 && <i className="bell-dot" />}
          </button>
          {remindersOpen && <section className="reminder-menu" aria-label={t('Daftar pengingat', 'Reminders')}>
            <strong>{t('Pengingat dalam aplikasi', 'In-app reminders')}</strong>
            <small>{t('Agenda kelompok hari ini dan peristiwa langit dalam 24 jam. Tidak ada pemberitahuan saat aplikasi ditutup.', 'Group events today and sky events within 24 hours. No alerts when the app is closed.')}</small>
            {!data.notify ? <p>{t('Pengingat dinonaktifkan di pengaturan profil.', 'Reminders are disabled in profile settings.')}</p> : reminders.length === 0 ? <p>{t('Tidak ada pengingat saat ini.', 'No reminders right now.')}</p> : <ul>{reminders.map((item) => <li key={item.id}><b>{item.title}</b><small>{item.kind === 'group' ? t('Agenda kelompok hari ini', 'Group event today') : new Date(item.date).toLocaleString(data.lang === 'en' ? 'en-GB' : 'id-ID', { timeZone: zone(loc) })}</small></li>)}</ul>}
          </section>}
        </div>}
        <div className="account-menu-wrap">
          <button
            className={`account-control ${data.account ? '' : 'signed-out'}`}
            onClick={() => data.account ? setAccountOpen(value => !value) : open('auth')}
            aria-label={data.account ? t('Buka menu akun', 'Open account menu') : t('Masuk dengan Google', 'Sign in with Google')}
            aria-expanded={data.account ? accountOpen : undefined}
          >
            {data.account
              ? <img src={data.account.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(data.account.name)}`} alt="" referrerPolicy="no-referrer" />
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
            <button type="button" role="menuitem" onClick={openProfileEditor}><Edit3 size={18}/><span><b>{t('Edit profil','Edit profile')}</b><small>{t('Ubah nama dan informasi profil','Change name and profile information')}</small></span></button>
            <button type="button" role="menuitem" className="danger" onClick={() => { setAccountOpen(false); logout(); }}><LogOut size={18}/><span><b>{t('Keluar','Sign out')}</b><small>{t('Akhiri sesi akun ini','End this account session')}</small></span></button>
          </div>}
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { page, t, data = {} } = usePFI();
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    if (!moreOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMoreOpen(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [moreOpen]);
  const primaryItems = navMain.filter(([id]) => ['beranda', 'hisab', 'komunitas'].includes(id));
  const role = data.account?.role;
  const moreItems = [
    ...navMain.filter(([id]) => !['beranda', 'hisab', 'komunitas'].includes(id)),
    ...navMore.filter(([id]) => id !== 'peta').filter(([id]) => {
      if (!['lembaga-owner', 'validasi-lembaga', 'moderasi'].includes(id)) return true;
      if (id === 'lembaga-owner') return role === 'owner';
      return ['reviewer', 'admin', 'owner'].includes(role);
    }),
    ['pengaturan', 'Pengaturan', 'Settings', Palette],
  ];
  const openMore = (id) => { setMoreOpen(false); go(id); };
  const moreActive = moreItems.some(([id]) => id === page);
  const categories = [
    [t('Observasi', 'Observation'), ['kalender', 'astronomi', 'peta', 'laporan']],
    [t('Referensi & alat', 'Reference & tools'), ['kamus', 'kalkulator']],
    [t('Komunitas & akun', 'Community & account'), ['lembaga', 'lembaga-owner', 'validasi-lembaga', 'moderasi', 'pengaturan']],
  ];

  return <>
    {moreOpen && <div
      className="bottom-sheet-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) setMoreOpen(false); }}
    >
      <section
        id="bottom-more-sheet"
        className="bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bottom-sheet-title"
      >
        <header>
          <div><small>PFI</small><h2 id="bottom-sheet-title">{t('Menu lainnya', 'More menu')}</h2></div>
          <button type="button" onClick={() => setMoreOpen(false)} aria-label={t('Tutup menu lainnya', 'Close more menu')}><X size={20} /></button>
        </header>
        {categories.map(([title, ids]) => {
          const items = moreItems.filter(([id]) => ids.includes(id));
          return items.length > 0 && <div className="bottom-sheet-group" key={title}>
            <h3>{title}</h3>
            <div className="bottom-sheet-grid">
              {items.map(([id, idname, en, I]) => <button
                type="button"
                key={id}
                className={`bottom-sheet-item ${page === id ? 'active' : ''}`}
                onClick={() => openMore(id)}
              >
                <I size={20} /><span>{t(idname, en)}</span><ChevronRight size={17} />
              </button>)}
            </div>
          </div>;
        })}
      </section>
    </div>}
    <nav className="bottom-nav" aria-label={t('Navigasi bawah', 'Bottom navigation')}>
      {primaryItems.map(([id, a, b, I]) => (
        <a
          key={id}
          href={routePath(id)}
          className={`bottom-item ${page === id ? 'active' : ''}`}
          aria-current={page === id ? 'page' : undefined}
          onClick={(event) => { event.preventDefault(); go(id); }}
        >
          <I size={22} />
          <span>{t(a, b)}</span>
        </a>
      ))}
      <button
        type="button"
        className={`bottom-item bottom-more ${moreOpen || moreActive ? 'active' : ''}`}
        aria-expanded={moreOpen}
        aria-controls="bottom-more-sheet"
        onClick={() => setMoreOpen(value => !value)}
      >
        <LayoutDashboard size={22} />
        <span>{t('Lainnya', 'More')}</span>
      </button>
    </nav>
  </>;
}
