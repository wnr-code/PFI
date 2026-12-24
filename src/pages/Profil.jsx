/* Profil anggota PFI */
import React, { useEffect, useMemo, useState } from 'react';
import { usePFI } from '../state.jsx';
import { api } from '../lib/api.js';
import { Bell, Building2, CalendarDays, Check, ChevronRight, FileText, Globe2, Languages, Mail, Medal, Phone, Save, Settings2, ShieldCheck, Sparkles, Trash2, Upload, UserRound, X } from 'lucide-react';

const roleInfo = {
  observer: ['Pengamat', 'Observer'], reviewer: ['Reviewer', 'Reviewer'], admin: ['Administrator', 'Administrator'], owner: ['Developers PFI', 'PFI Developers'],
};
const coverThemes = [
  ['orbit','Orbit satelit','Satellite orbit'],
  ['meteors','Bintang jatuh','Shooting stars'],
  ['rings','Cincin angkasa','Space rings'],
  ['constellation','Rasi bintang','Constellation'],
];

export default function Profil() {
  const { data, t, tell, setLang, setNotify, update, route, open, logout } = usePFI();
  const account = data.account;
  const publicUsername = route?.split('/')[0] === 'u' ? route.split('/')[1] : '';
  const [publicProfile, setPublicProfile] = useState(null);
  const [publicLoading, setPublicLoading] = useState(Boolean(publicUsername));
  const [publicError, setPublicError] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingCover, setSavingCover] = useState(false);
  const [showVerify, setShowVerify] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [evidence, setEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(() => ({ name: account?.name || '', username: account?.username || '', whatsapp: account?.whatsapp || '', org: account?.org || '', bio: account?.bio || '', avatarUrl: account?.avatarUrl || '', coverTheme: account?.coverTheme || 'orbit' }));
  useEffect(() => { if (account) setForm({ name: account.name || '', username: account.username || '', whatsapp: account.whatsapp || '', org: account.org || '', bio: account.bio || '', avatarUrl: account.avatarUrl || '', coverTheme: account.coverTheme || 'orbit' }); }, [account?.id, account?.name, account?.username, account?.whatsapp, account?.org, account?.bio, account?.avatarUrl, account?.coverTheme]);
  useEffect(() => { if (!settingsOpen) return undefined; const escape = event => event.key === 'Escape' && setSettingsOpen(false); window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape); }, [settingsOpen]);
  useEffect(() => {
    const openEditor = () => {
      if (sessionStorage.getItem('pfi:open-profile-editor') === '1') sessionStorage.removeItem('pfi:open-profile-editor');
      setEditing(true);
    };
    if (sessionStorage.getItem('pfi:open-profile-editor') === '1') openEditor();
    window.addEventListener('pfi:open-profile-editor', openEditor);
    return () => window.removeEventListener('pfi:open-profile-editor', openEditor);
  }, []);
  useEffect(() => {
    if (!publicUsername) return undefined;
    let active = true;
    setPublicLoading(true); setPublicError('');
    api(`/api/users/${encodeURIComponent(publicUsername)}`, 'GET')
      .then(profile => active && setPublicProfile(profile))
      .catch(error => active && setPublicError(error.message))
      .finally(() => active && setPublicLoading(false));
    return () => { active = false; };
  }, [publicUsername]);
  const completeness = useMemo(() => account ? Math.round(([account.name, account.email, account.org, account.bio, account.avatarUrl].filter(Boolean).length / 5) * 100) : 0, [account]);
  const contributions = useMemo(() => account ? (data.posts || []).filter(post => post.authorId === account.id).length : 0, [data.posts, account?.id]);

  if (publicUsername) {
    if (publicLoading) return <div className="profile-public-state">{t('Memuat profil…','Loading profile…')}</div>;
    if (publicError || !publicProfile) return <div className="profile-public-state"><b>{t('Profil tidak ditemukan','Profile not found')}</b><p>{publicError}</p>{!account&&<button className="btn primary" onClick={()=>open('auth')}>{t('Masuk','Sign in')}</button>}</div>;
    const profileIsOwner = publicProfile.role === 'owner';
    const profileRole = roleInfo[publicProfile.role] || roleInfo.observer;
    const profileVerified = profileIsOwner || publicProfile.verification === 'verified';
    const profileInitials = publicProfile.name.split(' ').map(word=>word[0]).join('').slice(0,2);
    const publicAvatar = publicProfile.avatarUrl ? <img src={publicProfile.avatarUrl} alt={publicProfile.name} referrerPolicy="no-referrer"/> : <span>{profileInitials}</span>;
    return <div className={`page-wrap profile-page public-profile-page${profileIsOwner ? ' owner-public-profile' : ''}`}>
      {profileIsOwner ? (
        <section className="owner-profile-hero" aria-label={t('Profil Developers PFI','PFI Developers profile')}>
          <div className="owner-profile-hero-main">
            <div className="profile-avatar-frame">{publicAvatar}</div>
            <div className="profile-person">
              <span className="owner-profile-eyebrow"><ShieldCheck size={14}/>{t('DEVELOPERS PFI','PFI DEVELOPERS')}</span>
              <div className="profile-name"><h2>{publicProfile.name}</h2><span className="verified-mark developer-verified" title={t('Developers PFI terverifikasi','Verified PFI Developers')} aria-label={t('Developers PFI terverifikasi','Verified PFI Developers')}><Check size={16}/></span></div>
              <span className="profile-username">@{publicProfile.username}</span>
              <p>{publicProfile.org||t('Anggota Platform Falak Indonesia','Platform Falak Indonesia member')}</p>
            </div>
          </div>
          <div className="owner-verification-badge"><ShieldCheck size={17}/><span><b>{t('Developers PFI','PFI Developers')}</b><small>{t('Terverifikasi khusus PFI','PFI special verification')}</small></span></div>
          {!account&&<button className="btn primary public-profile-login" onClick={()=>open('auth')}>{t('Masuk','Sign in')}</button>}
        </section>
      ) : (
        <>
          <section className={`profile-cover cover-${publicProfile.coverTheme || 'orbit'}`} style={{ '--profile-cover-image': "url('/images/observatory-night.webp')" }}><div className="profile-cover-copy"><span>PFI PUBLIC PROFILE</span><h1>{t('Profil Anggota','Member Profile')}</h1><p>{t('Identitas publik anggota Platform Falak Indonesia.','Public member identity on Platform Falak Indonesia.')}</p></div>{!account&&<button className="btn primary public-profile-login" onClick={()=>open('auth')}>{t('Masuk','Sign in')}</button>}<svg className="profile-cover-wave" viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden="true"><path d="M0,62 C72,108 154,136 274,114 C438,84 520,34 692,72 C952,132 1186,18 1440,68 L1440,150 L0,150 Z"/></svg></section>
          <section className="profile-identity"><div className="profile-avatar-frame">{publicAvatar}</div><div className="profile-person"><div className="profile-name"><h2>{publicProfile.name}</h2>{profileVerified&&<span className="verified-mark" title={t('Akun terverifikasi','Verified account')}><Check size={13}/></span>}</div><span className="profile-username">@{publicProfile.username}</span><p>{publicProfile.org||t('Anggota Platform Falak Indonesia','Platform Falak Indonesia member')}</p><div className="profile-badges"><span className={`role-badge ${publicProfile.role}`}><UserRound size={12}/>{t(...profileRole)}</span></div></div></section>
        </>
      )}
      <section className="profile-stat-strip">
        <div><b>{publicProfile.contributions}</b><small>{t('Kontribusi publik','Public contributions')}</small></div>
        {profileIsOwner ? <div><b>{t('Terverifikasi','Verified')}</b><small>{t('Developers PFI','PFI Developers')}</small></div> : <div><b>{profileVerified?t('Ya','Yes'):t('Belum','Not yet')}</b><small>{t('Terverifikasi','Verified')}</small></div>}
        <div><b>{publicProfile.created?new Date(publicProfile.created).getFullYear():'—'}</b><small>{t('Bergabung','Joined')}</small></div>
      </section>
      <section className={`profile-panel profile-about public-profile-about${profileIsOwner ? ' owner-profile-about' : ''}`}>
        <header><div><span>{profileIsOwner?t('DEVELOPERS PFI','PFI DEVELOPERS'):t('TENTANG','ABOUT')}</span><h2>{profileIsOwner?t('Profil Developers PFI','PFI Developers profile'):t('Profil publik','Public profile')}</h2></div><UserRound size={20}/></header>
        <p>{publicProfile.bio||t('Anggota ini belum menambahkan bio publik.','This member has not added a public bio.')}</p>
      </section>
    </div>;
  }
  if (!account) return null;
  const verified = account.role === 'owner' || account.verification === 'verified';
  const role = roleInfo[account.role] || roleInfo.observer;
  const initials = account.name.split(' ').map((word) => word[0]).join('').slice(0, 2);

  const saveProfile = async (event) => {
    event.preventDefault(); setSaving(true);
    try {
      const next = await api('/api/profile', 'PUT', form);
      update({ account: next }); setForm({ name: next.name, username: next.username || '', whatsapp: next.whatsapp || '', org: next.org || '', bio: next.bio || '', avatarUrl: next.avatarUrl || '', coverTheme: next.coverTheme || 'orbit' });
      setEditing(false); tell(t('Profil berhasil diperbarui.', 'Profile updated.'));
    } catch (error) { tell(error.message); } finally { setSaving(false); }
  };
  const saveCoverTheme = async (coverTheme) => {
    if (savingCover || coverTheme === (account.coverTheme || 'orbit')) return;
    setSavingCover(true);
    try {
      const next = await api('/api/profile', 'PUT', { name: account.name, org: account.org || '', bio: account.bio || '', avatarUrl: account.avatarUrl || '', coverTheme });
      update({ account: next }); setForm(current => ({ ...current, coverTheme: next.coverTheme || coverTheme }));
      tell(t('Sampul profil berhasil diganti.', 'Profile cover updated.'));
    } catch (error) { tell(error.message); } finally { setSavingCover(false); }
  };
  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) return tell(t('Gunakan gambar JPEG, PNG, atau WebP.', 'Use a JPEG, PNG, or WebP image.'));
    if (file.size > 2 * 1024 * 1024) return tell(t('Ukuran avatar maksimal 2 MB.', 'Avatar size is limited to 2 MB.'));
    setUploadingAvatar(true);
    try {
      const body = new FormData(); body.append('avatar', file);
      const result = await api('/api/profile/avatar', 'POST', body);
      const next = { ...account, avatarUrl: result.avatarUrl };
      update({ account: next }); setForm(current => ({ ...current, avatarUrl: result.avatarUrl }));
      tell(t('Avatar berhasil diperbarui.', 'Avatar updated.'));
    } catch (error) { tell(error.message); } finally { setUploadingAvatar(false); }
  };
  const submitVerification = async () => {
    if (evidence.trim().length < 20) return tell(t('Keterangan bukti minimal 20 karakter.', 'Evidence must be at least 20 characters.'));
    setSubmitting(true);
    try { await api('/api/verification', 'POST', { evidence: evidence.trim() }); update({ account: { ...account, verification: 'pending' } }); tell(t('Pengajuan verifikasi berhasil dikirim.', 'Verification request submitted.')); setShowVerify(false); }
    catch (error) { tell(error.message); } finally { setSubmitting(false); }
  };
  const openSelfDeletion = () => {
    setSettingsOpen(false); setDeleteConfirmation(''); setDeleteOpen(true);
  };
  const confirmSelfDeletion = async (event) => {
    event.preventDefault();
    if (deleting || deleteConfirmation !== 'HAPUS AKUN SAYA') return;
    setDeleting(true);
    try {
      const result = await api('/api/account', 'DELETE', { confirmation: 'HAPUS AKUN SAYA' });
      setDeleteOpen(false);
      // The server has revoked every session. The shared logout also clears
      // private offline data and returns the signed-out user to the dashboard.
      try { await logout(); } catch { /* local sign-out is already complete */ }
      tell(result.warning || (result.ok === false ? t('Data akun telah dihapus, tetapi pembersihan penyimpanan perlu ditindaklanjuti.', 'Account data was deleted, but storage cleanup needs follow-up.') : t('Akun dan seluruh konten terkait telah dihapus permanen.', 'Your account and all related content have been permanently deleted.')));
    } catch (error) { tell(error.message); }
    finally { setDeleting(false); }
  };

  return <div className="page-wrap profile-page">
    <section className={`profile-cover cover-${account.coverTheme || 'orbit'}`} style={{ '--profile-cover-image': "url('/images/observatory-night.webp')" }}>
      <div className="profile-cover-animation" aria-hidden="true"><i className="cover-orbit orbit-one"><b/></i><i className="cover-orbit orbit-two"><b/></i><i className="cover-meteor meteor-one"/><i className="cover-meteor meteor-two"/><i className="cover-ring ring-one"/><i className="cover-ring ring-two"/><span className="cover-stars">✦ · ✧ · ✦ · ✧</span></div>
      <div className="profile-cover-copy"><span>PFI MEMBER SPACE</span><h1>{t('Profil Anggota', 'Member Profile')}</h1><p>{t('Identitas dan kontribusi Anda di jaringan pengamat falak Indonesia.', 'Your identity and contributions in Indonesia’s astronomy observer network.')}</p></div>
      <div className="profile-cover-actions"><button className="profile-settings-trigger" onClick={() => setSettingsOpen(true)} aria-label={t('Buka pengaturan tampilan','Open appearance settings')}><Settings2 size={19}/><span>{t('Tampilan','Appearance')}</span></button></div>
      <svg className="profile-cover-wave" viewBox="0 0 1440 150" preserveAspectRatio="none" aria-hidden="true"><path d="M0,62 C72,108 154,136 274,114 C438,84 520,34 692,72 C952,132 1186,18 1440,68 L1440,150 L0,150 Z"/></svg>
    </section>

    <section className="profile-identity">
      <div className="profile-avatar-frame" title={t('Bingkai Kontributor PFI', 'PFI Contributor frame')}>
        {account.avatarUrl ? <img src={account.avatarUrl} alt={account.name} referrerPolicy="no-referrer"/> : <span>{initials}</span>}
        <i><Sparkles size={12}/></i>
      </div>
      <div className="profile-person">
        <div className="profile-name"><h2>{account.name}</h2>{verified && <span className={`verified-mark${account.role === 'owner' ? ' developer-verified' : ''}`} title={account.role === 'owner' ? t('Developers PFI terverifikasi','Verified PFI Developers') : t('Akun terverifikasi', 'Verified account')}><Check size={13}/></span>}</div>
        {account.username && <a className="profile-username" href={`/u/${account.username}`}>@{account.username}</a>}
        <p>{account.org || t('Anggota Platform Falak Indonesia', 'Platform Falak Indonesia member')}</p>
        <div className="profile-badges"><span className={`role-badge ${account.role}`}><UserRound size={12}/>{t(...role)}</span><span className="frame-badge"><Medal size={12}/>{t('Bingkai Kontributor', 'Contributor frame')}</span></div>
      </div>
      <div className="profile-trust"><small>{t('STATUS AKUN', 'ACCOUNT STATUS')}</small><b>{verified ? t('Terverifikasi', 'Verified') : account.verification === 'pending' ? t('Sedang ditinjau', 'Under review') : t('Belum terverifikasi', 'Not verified')}</b><span>{account.role === 'owner' ? t('Akses Developers PFI terverifikasi','PFI Developers verified') : verified ? t('Identitas telah diperiksa PFI', 'Identity reviewed by PFI') : t('Lengkapi profil dan ajukan verifikasi', 'Complete your profile and request verification')}</span><div className="profile-completeness"><i style={{width:`${completeness}%`}}/><small>{t('Kelengkapan profil','Profile completeness')} {completeness}%</small></div></div>
    </section>

    <section className="profile-stat-strip" aria-label={t('Ringkasan profil','Profile summary')}><div><b>{contributions}</b><small>{t('Kontribusi','Contributions')}</small></div><div><b>{(data.groups || []).length}</b><small>{t('Lembaga/grup','Institutions/groups')}</small></div><div><b>{completeness}%</b><small>{t('Kelengkapan','Completeness')}</small></div></section>

    <nav className="mobile-profile-tools" aria-label={t('Tindakan profil','Profile actions')}><button type="button" onClick={()=>setSettingsOpen(true)}><span><Settings2 size={20}/></span><div><b>{t('Tampilan & pengaturan','Appearance & settings')}</b><small>{t('Avatar, sampul, bahasa, dan akun','Avatar, cover, language, and account')}</small></div><ChevronRight size={19}/></button><button type="button" onClick={()=>{if(!['pending','verified'].includes(account.verification))setShowVerify(value=>!value)}}><span><ShieldCheck size={20}/></span><div><b>{t('Status verifikasi','Verification status')}</b><small>{verified?t('Identitas telah diverifikasi','Identity verified'):account.verification==='pending'?t('Pengajuan sedang ditinjau','Request under review'):t('Ajukan pemeriksaan identitas','Request identity review')}</small></div><ChevronRight size={19}/></button><button type="button" onClick={()=>setSettingsOpen(true)}><span><Bell size={20}/></span><div><b>{t('Notifikasi','Notifications')}</b><small>{data.notify?t('Pengingat dalam aplikasi aktif','In-app reminders enabled'):t('Pengingat dalam aplikasi nonaktif','In-app reminders disabled')}</small></div><ChevronRight size={19}/></button></nav>

    <div className="profile-layout">
      <main>
        {editing && <div className="profile-edit-backdrop" onMouseDown={event=>event.target===event.currentTarget&&setEditing(false)}><form className="profile-panel profile-form" role="dialog" aria-modal="true" aria-labelledby="profile-edit-title" onSubmit={saveProfile}>
          <header><div><span>{t('EDIT PROFIL', 'EDIT PROFILE')}</span><h2 id="profile-edit-title">{t('Ubah informasi publik', 'Edit public information')}</h2></div><button type="button" className="profile-edit-close" onClick={()=>setEditing(false)} aria-label={t('Tutup editor','Close editor')}><X size={20}/></button></header>
          <div className="profile-fields">
            <label><span><UserRound size={15}/>{t('Nama lengkap', 'Full name')}</span><input value={form.name} onChange={e => setForm({...form, name:e.target.value})} minLength={2} maxLength={80} required/></label>
            <label><span><UserRound size={15}/>{t('Nama pengguna', 'Username')}</span><input value={form.username} onChange={e => setForm({...form, username:e.target.value})} minLength={3} maxLength={30} pattern="[a-z0-9]+(?:-[a-z0-9]+)*"/><small>{t('Huruf kecil, angka, dan tanda hubung; unik.', 'Lowercase letters, numbers, and hyphens; unique.')}</small></label>
            <label><span><Phone size={15}/>{t('Nomor WhatsApp · privat', 'WhatsApp number · private')}</span><input type="tel" value={form.whatsapp} onChange={e => setForm({...form, whatsapp:e.target.value})} autoComplete="tel" placeholder="+628123456789"/></label>
            <label><span><Building2 size={15}/>{t('Organisasi / lembaga', 'Organization')}</span><input value={form.org} onChange={e => setForm({...form, org:e.target.value})} maxLength={120}/></label>
            <label className="wide"><span><FileText size={15}/>{t('Tentang Anda', 'About you')}</span><textarea value={form.bio} onChange={e => setForm({...form, bio:e.target.value})} maxLength={360} rows={4} placeholder={t('Ceritakan bidang dan pengalaman pengamatan Anda…', 'Share your field and observation experience…')}/><small>{form.bio.length}/360</small></label>
          </div>
          <button className="btn primary" disabled={saving}><Save size={16}/>{saving ? t('Menyimpan…', 'Saving…') : t('Simpan perubahan', 'Save changes')}</button>
        </form></div>}<section className="profile-panel profile-about"><header><div><span>{t('TENTANG', 'ABOUT')}</span><h2>{t('Profil profesional', 'Professional profile')}</h2></div><UserRound size={20}/></header><p>{account.bio || t('Belum ada bio. Tambahkan bidang keahlian, pengalaman rukyat, atau kegiatan falaq Anda agar anggota lain lebih mengenal Anda.', 'No bio yet. Add your expertise, observation experience, or astronomy activities so other members can know you better.')}</p><dl><div><dt><Mail size={14}/>{t('Email akun · privat', 'Account email · private')}</dt><dd>{account.email}</dd></div><div><dt><Phone size={14}/>{t('WhatsApp · privat', 'WhatsApp · private')}</dt><dd>{account.whatsapp || t('Belum diisi', 'Not provided')}</dd></div><div><dt><CalendarDays size={14}/>{t('Bergabung', 'Joined')}</dt><dd>{account.created ? new Date(account.created).toLocaleDateString(data.lang === 'id' ? 'id-ID' : 'en-US', {month:'long', year:'numeric'}) : '—'}</dd></div><div><dt><Medal size={14}/>{t('Peran anggota', 'Member role')}</dt><dd>{t(...role)}</dd></div><div><dt><ShieldCheck size={14}/>{t('Status verifikasi', 'Verification status')}</dt><dd>{verified?t('Terverifikasi','Verified'):account.verification==='pending'?t('Sedang ditinjau','Under review'):t('Belum terverifikasi','Not verified')}</dd></div></dl>{account.reviewNote&&<div className="profile-review-note"><ShieldCheck size={16}/><span><b>{t('Catatan peninjau','Reviewer note')}</b>{account.reviewNote}</span></div>}</section>

        {showVerify && <section className="profile-panel verify-panel"><header><div><span>{t('VERIFIKASI', 'VERIFICATION')}</span><h2>{t('Ajukan tanda centang', 'Request verified mark')}</h2></div><ShieldCheck size={20}/></header><p>{t('Jelaskan lembaga, pengalaman, atau bukti kegiatan pengamatan Anda.', 'Describe your institution, experience, or observation evidence.')}</p><label className="verification-evidence">{t('Keterangan bukti','Evidence description')}<textarea value={evidence} onChange={e=>setEvidence(e.target.value)} rows={5} minLength={20} maxLength={1000} placeholder={t('Contoh: lembaga, pengalaman rukyat, tautan publikasi, atau kegiatan falak…','Example: institution, observation experience, publication links, or astronomy activities…')}/><small>{evidence.length}/1000 · {t('minimal 20 karakter','minimum 20 characters')}</small></label><div className="verify-actions"><button className="btn secondary" type="button" onClick={()=>setShowVerify(false)}>{t('Batal','Cancel')}</button><button className="btn primary" disabled={submitting||evidence.trim().length<20} onClick={submitVerification}>{submitting ? t('Mengirim…','Submitting…') : t('Kirim pengajuan','Submit request')}</button></div></section>}
      </main>

      <aside className="profile-sidebar">
        <button className="profile-settings-card" onClick={()=>setSettingsOpen(true)}><span className="profile-settings-icon"><Settings2 size={22}/></span><span><b>{t('Pengaturan profil','Profile settings')}</b><small>{t('Sampul, avatar, bahasa, dan akun','Cover, avatar, language, and account')}</small></span></button>
        {!['pending','verified'].includes(account.verification) && <button className="profile-verify-action" onClick={()=>setShowVerify(!showVerify)}><ShieldCheck size={20}/><span><b>{t('Dapatkan tanda terverifikasi','Get verified')}</b><small>{t('Ajukan pemeriksaan identitas','Request an identity review')}</small></span></button>}
      </aside>
    </div>

    {settingsOpen && <div className="profile-settings-backdrop" onMouseDown={event=>event.target===event.currentTarget&&setSettingsOpen(false)}><section className="profile-settings-sheet" role="dialog" aria-modal="true" aria-labelledby="profile-settings-title"><header><div><span className="profile-settings-sheet-icon"><Settings2 size={22}/></span><div><small>PFI MEMBER</small><h2 id="profile-settings-title">{t('Pengaturan profil','Profile settings')}</h2></div></div><button type="button" onClick={()=>setSettingsOpen(false)} aria-label={t('Tutup pengaturan','Close settings')}><X size={21}/></button></header><div className="profile-settings-content"><section className="profile-appearance-settings"><h3><Sparkles size={18}/>{t('Tampilan profil','Profile appearance')}</h3><p>{t('Ganti avatar dan pilih animasi sampul yang tampil di halaman profil Anda.','Change your avatar and choose the animated cover shown on your profile page.')}</p><div className="settings-avatar-row"><div className="profile-avatar-preview">{account.avatarUrl?<img src={account.avatarUrl} alt=""/>:<b>{initials}</b>}</div><div><b>{t('Foto profil','Profile photo')}</b><small>{t('JPEG, PNG, atau WebP · maksimal 2 MB','JPEG, PNG, or WebP · maximum 2 MB')}</small><label className={`profile-upload-button ${uploadingAvatar?'disabled':''}`}><Upload size={16}/>{uploadingAvatar?t('Mengunggah…','Uploading…'):t('Ganti avatar','Change avatar')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadAvatar} disabled={uploadingAvatar}/></label></div></div><div className="settings-cover-title"><b>{t('Animasi sampul','Cover animation')}</b><small>{savingCover?t('Menyimpan pilihan…','Saving selection…'):t('Sentuh salah satu sampul untuk langsung menerapkannya.','Tap a cover to apply it immediately.')}</small></div><div className="settings-cover-grid">{coverThemes.map(([id,idLabel,enLabel])=><button type="button" key={id} className={(account.coverTheme||'orbit')===id?'selected':''} aria-pressed={(account.coverTheme||'orbit')===id} disabled={savingCover} onClick={()=>saveCoverTheme(id)}><span className={`cover-preview cover-${id}`}><i/><b/></span><strong>{t(idLabel,enLabel)}</strong>{(account.coverTheme||'orbit')===id&&<Check size={15}/>}</button>)}</div></section><section><h3><Bell size={18}/>{t('Notifikasi','Notifications')}</h3><div className="setting-row"><div><Bell size={18}/><span><b>{t('Pengingat dalam aplikasi','In-app reminders')}</b><small>{t('Agenda kelompok hari ini dan peristiwa langit dalam 24 jam. Hanya saat aplikasi dibuka; bukan push atau email.', 'Group events today and sky events within 24 hours. Only while the app is open; not push or email.')}</small></span></div><button role="switch" aria-label={t('Aktifkan pengingat dalam aplikasi','Enable in-app reminders')} aria-checked={data.notify} className={`profile-switch ${data.notify?'on':''}`} onClick={()=>setNotify(!data.notify)}><i/></button></div></section><section><h3><Languages size={18}/>{t('Bahasa aplikasi','Application language')}</h3><button className="profile-language-choice" onClick={()=>setLang(data.lang==='id'?'en':'id')}><Globe2 size={19}/><span><b>{data.lang==='id'?'Bahasa Indonesia':'English'}</b><small>{t('Sentuh untuk menggunakan English','Tap to use Bahasa Indonesia')}</small></span><span className="mini-action">{t('Ubah','Change')}</span></button></section><section><h3><ShieldCheck size={18}/>{t('Keamanan akun','Account security')}</h3><div className="profile-security-note"><ShieldCheck size={20}/><span><b>{t('Identitas Google terhubung','Google identity connected')}</b><small>{t('PFI tidak menyimpan atau meminta kata sandi Google Anda.','PFI does not store or request your Google password.')}</small></span></div><button type="button" className="profile-danger-action" onClick={openSelfDeletion}><Trash2 size={18}/><span><b>{t('Hapus akun saya','Delete my account')}</b><small>{t('Penghapusan permanen dengan konfirmasi eksplisit.','Permanent deletion with explicit confirmation.')}</small></span></button></section></div></section></div>}

    {deleteOpen && <div className="deletion-backdrop" onMouseDown={event=>event.target===event.currentTarget&&!deleting&&setDeleteOpen(false)}><section className="deletion-dialog" role="dialog" aria-modal="true" aria-labelledby="self-delete-title"><header><span><Trash2 size={21}/></span><div><small>PERMANEN · TIDAK DAPAT DIBATALKAN</small><h2 id="self-delete-title">{t('Hapus akun saya','Delete my account')}</h2></div></header><div className="deletion-dialog-body"><p>{t('Akun Anda, sesi, foto, avatar, postingan, komentar, agenda, serta lembaga yang disetujui dan seluruh konten terkait akan dihapus permanen. Konten anggota lain pada lembaga tersebut juga ikut dihapus.','Your account, sessions, photos, avatar, posts, comments, agendas, approved institutions, and all related content will be permanently deleted. Content from other members on those institutions will also be deleted.')}</p><form onSubmit={confirmSelfDeletion}><label htmlFor="self-delete-confirmation">{t('Ketik konfirmasi berikut:','Type the following confirmation:')}</label><code>HAPUS AKUN SAYA</code><input id="self-delete-confirmation" value={deleteConfirmation} onChange={event=>setDeleteConfirmation(event.target.value)} autoComplete="off" autoFocus required disabled={deleting}/><div className="deletion-dialog-actions"><button type="button" className="btn secondary" onClick={()=>setDeleteOpen(false)} disabled={deleting}>{t('Batal','Cancel')}</button><button type="submit" className="btn danger" disabled={deleting||deleteConfirmation!=='HAPUS AKUN SAYA'}>{deleting?t('Menghapus…','Deleting…'):t('Hapus permanen','Delete permanently')}</button></div></form></div></section></div>}
  </div>;
}
