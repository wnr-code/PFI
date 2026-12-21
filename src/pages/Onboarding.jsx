import React, { useEffect, useState } from 'react';
import { Building2, Check, FileText, Mail, Phone, Save, UserRound } from 'lucide-react';
import { go, usePFI } from '../state.jsx';
import { api } from '../lib/api.js';

const initialForm = (account) => ({
  name: account?.name || '',
  username: account?.username || '',
  whatsapp: account?.whatsapp || '',
  org: account?.org || '',
  bio: account?.bio || '',
});

export default function Onboarding() {
  const { data, t, tell, update } = usePFI();
  const account = data.account;
  const [form, setForm] = useState(() => initialForm(account));
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (account) setForm(initialForm(account)); }, [account?.id]);

  if (!account) return null;
  if (!account.onboardingRequired) {
    return <div className="page-wrap" style={{ maxWidth: 720, margin: '0 auto' }}>
      <section className="profile-panel" style={{ padding: 32, textAlign: 'center' }}>
        <Check size={32} style={{ color: 'var(--gold)', margin: '0 auto 14px' }}/>
        <h1>{t('Onboarding sudah selesai', 'Onboarding complete')}</h1>
        <p>{t('Identitas Anda sudah tersimpan. Login berikutnya langsung membuka aplikasi.', 'Your identity is saved. Your next login goes straight to the app.')}</p>
        <button type="button" className="btn primary" onClick={() => go('profil')}>{t('Buka profil', 'Open profile')}</button>
      </section>
    </div>;
  }

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const next = await api('/api/profile', 'PUT', {
        ...form,
        name: form.name.trim(), username: form.username.trim(), whatsapp: form.whatsapp.trim(),
        org: form.org.trim(), bio: form.bio.trim(),
        avatarUrl: account.avatarUrl || '', coverTheme: account.coverTheme || 'orbit',
        completeOnboarding: true,
      });
      update({ account: { ...account, ...next, onboardingRequired: next.onboardingRequired ?? false } });
      tell(t('Identitas berhasil disimpan. Selamat datang di PFI!', 'Identity saved. Welcome to PFI!'));
      go('profil');
    } catch (error) { tell(error.message || t('Identitas belum dapat disimpan.', 'Identity could not be saved.')); }
    finally { setSaving(false); }
  };

  return <div className="page-wrap" style={{ maxWidth: 760, margin: '0 auto' }}>
    <section className="profile-panel" style={{ padding: 28 }}>
      <header><div><span>{t('SELAMAT DATANG DI PFI', 'WELCOME TO PFI')}</span><h1>{t('Lengkapi identitas Anda', 'Complete your identity')}</h1></div><UserRound size={25}/></header>
      <p>{t('Nama dan email dari Google sudah diisikan sebagai awal. Periksa data, pilih username, dan tambahkan nomor WhatsApp Anda.', 'Your Google name and email are prefilled. Review them, choose a username, and add your WhatsApp number.')}</p>
      <form onSubmit={submit}>
        <div className="profile-fields">
          <label><span><UserRound size={15}/>{t('Nama lengkap', 'Full name')}</span><input value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} minLength={2} maxLength={80} autoComplete="name" required/></label>
          <label><span><UserRound size={15}/>{t('Nama pengguna', 'Username')}</span><input value={form.username} onChange={event => setForm({ ...form, username: event.target.value })} minLength={3} maxLength={30} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" autoComplete="username" placeholder={t('contoh: pengamat-hilal', 'example: sky-observer')} required/><small>{t('Huruf kecil, angka, dan tanda hubung; unik.', 'Lowercase letters, numbers, and hyphens; unique.')}</small></label>
          <label className="wide"><span><Mail size={15}/>{t('Email Google · privat', 'Google email · private')}</span><input value={account.email || ''} readOnly aria-readonly="true"/></label>
          <label><span><Phone size={15}/>{t('Nomor WhatsApp', 'WhatsApp number')}</span><input type="tel" value={form.whatsapp} onChange={event => setForm({ ...form, whatsapp: event.target.value })} placeholder="+628123456789" autoComplete="tel" required/><small>{t('Privat; tidak ditampilkan di profil publik.', 'Private; never shown on your public profile.')}</small></label>
          <label><span><Building2 size={15}/>{t('Organisasi / lembaga', 'Organization')}</span><input value={form.org} onChange={event => setForm({ ...form, org: event.target.value })} maxLength={120}/></label>
          <label className="wide"><span><FileText size={15}/>{t('Tentang Anda', 'About you')}</span><textarea value={form.bio} onChange={event => setForm({ ...form, bio: event.target.value })} maxLength={360} rows={4} placeholder={t('Bidang, pengalaman, atau kegiatan pengamatan Anda…', 'Your field, experience, or observation activities…')}/><small>{form.bio.length}/360</small></label>
        </div>
        <button className="btn primary" disabled={saving}><Save size={16}/>{saving ? t('Menyimpan…', 'Saving…') : t('Simpan dan lanjutkan', 'Save and continue')}</button>
      </form>
    </section>
  </div>;
}
