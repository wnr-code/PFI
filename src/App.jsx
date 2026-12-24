/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React from 'react';
import { Check, Copy, LockKeyhole, BookOpen } from 'lucide-react';
import { go, usePFI } from './state.jsx';
import { Sidebar, Topbar, BottomNav } from './components/Shell.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Jelajah from './pages/Jelajah.jsx';
import AkunHub from './pages/AkunHub.jsx';
import Hisab from './pages/Hisab.jsx';
import Kalender from './pages/Kalender.jsx';
import Astronomi from './pages/Astronomi.jsx';
import Komunitas from './pages/Komunitas.jsx';
import Profil from './pages/Profil.jsx';
import Onboarding from './pages/Onboarding.jsx';
import PetaRukyat from './pages/PetaRukyat.jsx';
import Laporan from './pages/Laporan.jsx';
import Kamus from './pages/Kamus.jsx';
import KalkulatorLapangan from './pages/KalkulatorLapangan.jsx';
import Pengaturan from './pages/Pengaturan.jsx';
import AjukanLembaga from './pages/AjukanLembaga.jsx';
import ValidasiLembaga from './pages/ValidasiLembaga.jsx';
import Moderasi from './pages/Moderasi.jsx';
import LembagaFalaq from './pages/LembagaFalaq.jsx';
import { PedomanKeanggotaan, PedomanLembaga, PedomanVerifikasi, PedomanKeahlian, PedomanRukyat, PedomanEtika } from './pages/PedomanDetail.jsx';

const routes = {
  beranda: Dashboard,
  jelajah: Jelajah,
  akun: AkunHub,
  hisab: Hisab,
  kalender: Kalender,
  astronomi: Astronomi,
  komunitas: Komunitas,
  profil: Profil,
  onboarding: Onboarding,
  u: Profil,
  peta: PetaRukyat,
  laporan: Laporan,
  kamus: Kamus,
  kalkulator: KalkulatorLapangan,
  pengaturan: Pengaturan,
  'ajukan-lembaga': AjukanLembaga,
  'validasi-lembaga': ValidasiLembaga,
  moderasi: Moderasi,
  lembaga: LembagaFalaq,
  'lembaga-owner': LembagaFalaq,
  'pedoman-keanggotaan': PedomanKeanggotaan,
  'pedoman-lembaga': PedomanLembaga,
  'pedoman-verifikasi': PedomanVerifikasi,
  'pedoman-keahlian': PedomanKeahlian,
  'pedoman-rukyat': PedomanRukyat,
  'pedoman-etika': PedomanEtika,
};


function CalculationSignIn({ page }) {
  const { open, t } = usePFI();
  const isHisab = page === 'hisab';
  return <section className="card calculation-signin" aria-labelledby="calculation-signin-title">
    <span className="section-kicker"><LockKeyhole size={16}/> {t('AKSES PERHITUNGAN', 'CALCULATION ACCESS')}</span>
    <h1 id="calculation-signin-title">{isHisab ? t('Hisab memerlukan akun', 'Sign in to use Hisab') : t('Kalkulator Lapangan memerlukan akun', 'Sign in to use the Field Calculator')}</h1>
    <p>{t('Masuk untuk menghitung dan menggunakan lembar kerja. Pengunjung tetap dapat membaca sumber dan batasan metode; hasil perhitungan bukan penetapan resmi.', 'Sign in to calculate and use worksheets. Visitors can still read method sources and limitations; calculation results are not official determinations.')}</p>
    <div className="calculation-signin-actions"><button className="btn primary" type="button" onClick={() => open('auth')}>{t('Masuk untuk menghitung', 'Sign in to calculate')}</button><a className="btn secondary" target="_blank" rel="noreferrer" href="https://github.com/wnr-code/PFI/blob/main/docs/referensi/README.md"><BookOpen size={17}/>{t('Baca sumber dan batasan', 'Read sources and limitations')}</a></div>
  </section>;
}

export default function App() {
  const { page, modal, toast, ready, data } = usePFI();
  const [copied, setCopied] = React.useState(false);
  // Community feeds and detail links are public. Only account-owned pages are
  // guarded; public member routes (`u/:username`) remain readable as well.
  const privateRoute = page === 'profil' || page === 'onboarding';
  const calculationRoute = page === 'hisab' || page === 'kalkulator';
  const Page = privateRoute && !data.account ? Dashboard : (routes[page] || Dashboard);
  const hasErrorCode = /Kode:\s*\S+/.test(toast);

  React.useEffect(() => setCopied(false), [toast]);
  React.useEffect(() => {
    if (!ready) return;
    const onboardingRequired = Boolean(data.account?.onboardingRequired);
    if (page === 'onboarding') {
      if (!data.account) go('beranda');
      else if (!onboardingRequired) go('profil');
    } else if (privateRoute && !data.account) {
      go('beranda');
    } else if (data.account && onboardingRequired) {
      // The server callback can land on /onboarding directly. This guard also
      // covers an existing session, a refresh, or a callback from an older build.
      go('onboarding');
    }
  }, [ready, privateRoute, page, data.account?.id, data.account?.onboardingRequired]);

  const copyError = async () => {
    try {
      await navigator.clipboard.writeText(toast);
      setCopied(true);
    } catch {
      // Clipboard access can be blocked by browser policy; keep the text visible.
      setCopied(false);
    }
  };

  return (
    <div className="app">
      <Sidebar />
      <div className="main-shell">
        <Topbar />
        <main className="main-content">
          <div className="app-page">
            {!ready ? (
              <div style={{ padding: 60, textAlign: 'center', color: '#747f8e' }}>
                PFI dimuat…
              </div>
            ) : (
              calculationRoute && !data.account ? <CalculationSignIn page={page}/> : <Page />
            )}
          </div>
        </main>
        <BottomNav />
      </div>
      {modal && modal.type === 'auth' && <AuthModal />}
      <div
        className={`toast ${toast ? 'show' : ''}`}
        style={undefined}
        role="status"
        aria-live="polite"
      >
        <span>{toast}</span>
        {hasErrorCode && <button
          type="button"
          className="toast-copy"
          onClick={copyError}
          aria-label={copied ? 'Kode kesalahan tersalin' : 'Salin kode kesalahan'}
          title={copied ? 'Tersalin' : 'Salin kode kesalahan'}
        >
          {copied ? <Check size={17} /> : <Copy size={17} />}
        </button>}
      </div>
    </div>
  );
}
