import React from 'react';
import { go, usePFI } from '../state.jsx';
import { UserRound, Palette, ChevronRight, LogIn, ShieldCheck } from 'lucide-react';

export default function AkunHub() {
  const { t, data, open } = usePFI();
  const account = data.account;
  return <div className="page-wrap page-enter account-hub">
    <header className="explore-intro"><span>{t('AKUN & PREFERENSI','ACCOUNT & PREFERENCES')}</span><h1>{account ? t('Akun saya','My account') : t('Akun PFI','PFI account')}</h1><p>{account ? account.name : t('Baca forum tanpa akun. Masuk hanya diperlukan untuk berkontribusi.', 'Read the forum without an account. Sign in only to contribute.')}</p></header>
    <section className="explore-list" aria-label={t('Akun dan pengaturan','Account and settings')}>
      {account ? <button type="button" className="explore-item" onClick={() => go('profil')}><span className="explore-icon"><UserRound size={23}/></span><span><b>{t('Profil saya','My profile')}</b><small>{t('Identitas dan kontribusi','Identity and contributions')}</small></span><ChevronRight size={18}/></button> : <button type="button" className="explore-item" onClick={() => open('auth')}><span className="explore-icon"><LogIn size={23}/></span><span><b>{t('Masuk','Sign in')}</b><small>{t('Untuk berdiskusi dan mengirim laporan','To discuss and submit reports')}</small></span><ChevronRight size={18}/></button>}
      <button type="button" className="explore-item" onClick={() => go('pengaturan')}><span className="explore-icon"><Palette size={23}/></span><span><b>{t('Tampilan & pengaturan','Appearance & settings')}</b><small>{t('Tema dan Mode Merah','Themes and red mode')}</small></span><ChevronRight size={18}/></button>
      {account?.role === 'owner' && <button type="button" className="explore-item" onClick={() => go('lembaga-owner')}><span className="explore-icon"><ShieldCheck size={23}/></span><span><b>{t('Owner lembaga','Institution owner')}</b><small>{t('Pengelolaan sesuai kewenangan','Role-based administration')}</small></span><ChevronRight size={18}/></button>}
      {account && ['owner','admin','reviewer'].includes(account.role) && <button type="button" className="explore-item" onClick={() => go('validasi-lembaga')}><span className="explore-icon"><ShieldCheck size={23}/></span><span><b>{t('Validasi lembaga','Institution validation')}</b><small>{t('Tinjau pengajuan lembaga','Review institution applications')}</small></span><ChevronRight size={18}/></button>}
      {account && ['owner','admin','reviewer'].includes(account.role) && <button type="button" className="explore-item" onClick={() => go('moderasi')}><span className="explore-icon"><ShieldCheck size={23}/></span><span><b>{t('Moderasi','Moderation')}</b><small>{t('Alat sesuai peran akun','Role-based tools')}</small></span><ChevronRight size={18}/></button>}
    </section>
  </div>;
}
