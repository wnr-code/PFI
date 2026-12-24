import { COMMUNITY_CATEGORIES } from '../lib/community-categories.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePFI, go } from '../state.jsx';
import { api } from '../lib/api.js';
import { PostCard, PostDetail } from './Komunitas.jsx';
import { institutionPageUrl, shareInstitutionPage } from '../lib/institution-share.js';
import {
  ArrowLeft, Building2, CheckCircle2, ChevronRight, Edit3, Globe, Heart,
  MapPin, MessageCircle, Plus, Search, Send, Share2, ShieldCheck, Trash2, UserRound, X,
} from 'lucide-react';

const PERMISSION_LABELS = {
  profile: ['Kelola profil fanpage', 'Manage fanpage profile'],
  posts: ['Kelola konten resmi', 'Manage official content'],
  comments: ['Moderasi komentar', 'Moderate comments'],
};

function initials(name) {
  return String(name || 'Lembaga').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function shareMessage(result, t, tell) {
  if (result.status === 'copied') tell(t('Tautan disalin.', 'Link copied.'));
  else if (result.status === 'manual') tell(`${t('Salin tautan ini:', 'Copy this link:')} ${result.url}`);
}

function Loading({ label }) {
  return <div className="community-state institution-state"><span className="loading-orbit"/><b>{label}</b></div>;
}

function InstitutionDirectory() {
  const { data, t } = usePFI();
  const [pages, setPages] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    api('/api/institution-pages').then((result) => {
      if (!cancelled) setPages(Array.isArray(result.pages) ? result.pages : []);
    }).catch((reason) => {
      if (!cancelled) setError(reason.message || t('Directory lembaga gagal dimuat.', 'The institution directory could not be loaded.'));
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [data.lang]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return pages;
    return pages.filter((page) => [page.name, page.region, page.tagline, page.description].some((value) => String(value || '').toLocaleLowerCase().includes(needle)));
  }, [pages, query]);

  return <div className="page-wrap institution-page community-page community-social-page institution-directory page-enter">
    <section className="institution-hero">
      <div className="institution-hero-copy"><div className="eyebrow"><i/> {t('RUANG LEMBAGA', 'INSTITUTION SPACE')}</div><h1>{t('Lembaga Falaq', 'Falaq Institutions')}</h1><p>{t('Halaman resmi lembaga mitra untuk informasi, panduan, dan diskusi falak. Bukan grup komunitas.', 'Official pages for partner institutions with information, guidance, and falaq discussions. Not a community group.')}</p></div>
      <div className="institution-hero-actions"><button type="button" className="btn primary" onClick={() => go('ajukan-lembaga')}><Building2 size={17}/>{t('Ajukan lembaga', 'Apply for an institution')}</button>{data.account?.role === 'owner' && <button type="button" className="btn secondary" onClick={() => go('lembaga-owner')}><ShieldCheck size={17}/>{t('Dashboard owner', 'Owner dashboard')}</button>}</div>
    </section>
    <section className="institution-directory-tools" aria-label={t('Pencarian lembaga', 'Institution search')}><label className="community-search"><Search size={18}/><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Cari nama, wilayah, atau program…', 'Search name, region, or program…')} aria-label={t('Cari lembaga', 'Search institutions')}/></label><span>{filtered.length} {t('lembaga', 'institutions')}</span></section>
    {loading ? <Loading label={t('Memuat lembaga…', 'Loading institutions…')}/> : error ? <div className="community-state empty" role="alert"><Building2 size={30}/><b>{t('Directory belum dapat dimuat', 'Directory is unavailable')}</b><p>{error}</p></div> : filtered.length ? <div className="institution-directory-grid">{filtered.map((page) => <a key={page.id} className="institution-directory-card" href={`/lembaga/${encodeURIComponent(page.slug)}`} onClick={(event) => { event.preventDefault(); go(`lembaga/${page.slug}`); }}><div className="institution-card-top"><span className="institution-avatar">{initials(page.name)}</span><span className="post-status verified"><CheckCircle2 size={13}/>{t('Mitra resmi', 'Official partner')}</span></div><h2>{page.name}</h2><p>{page.tagline || page.description || t('Halaman informasi resmi lembaga mitra PFI.', 'Official information page for a PFI partner institution.')}</p><div className="institution-card-meta"><span><MapPin size={14}/>{page.region || '—'}</span><ChevronRight size={17}/></div></a>)}</div> : <div className="community-state empty"><Building2 size={30}/><b>{query ? t('Tidak ada lembaga yang cocok', 'No matching institutions') : t('Belum ada fanpage lembaga', 'No institution fanpages yet')}</b><p>{query ? t('Coba kata kunci lain.', 'Try another keyword.') : t('Pengajuan yang disetujui owner akan tampil di directory ini.', 'Applications approved by the owner will appear here.')}</p>{!query && <button type="button" className="btn secondary" onClick={() => go('ajukan-lembaga')}>{t('Ajukan lembaga', 'Apply for an institution')}</button>}</div>}
  </div>;
}

function ManagerPanel({ page, initial, onClose, onPageUpdate, onPostChange, tell }) {
  const { t } = usePFI();
  const [tab, setTab] = useState(initial.owner || initial.permissions.includes('posts') ? 'posts' : initial.permissions.includes('profile') ? 'profile' : 'comments');
  const [profileForm, setProfileForm] = useState({ displayName: page.name, slug: page.slug, tagline: page.tagline || '', description: page.description || '', website: page.website || '' });
  const [postForm, setPostForm] = useState({ title: '', body: '', city: page.region || '', type: 'diskusi' });
  const [editingId, setEditingId] = useState('');
  const [busy, setBusy] = useState(false);
  const [managers, setManagers] = useState(initial.managers || []);
  const [comments, setComments] = useState(initial.comments || []);
  const [managerUser, setManagerUser] = useState('');
  const [managerPermissions, setManagerPermissions] = useState(['posts']);
  const panelRef = useRef(null);
  useEffect(() => {
    const outside = event => { if (!panelRef.current?.contains(event.target)) onClose(); };
    const escape = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown',outside);
    window.addEventListener('keydown',escape);
    return () => { document.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',escape); };
  }, [onClose]);
  const can = (permission) => initial.owner || initial.permissions.includes(permission);

  useEffect(() => { setProfileForm({ displayName: page.name, slug: page.slug, tagline: page.tagline || '', description: page.description || '', website: page.website || '' }); }, [page.slug, page.name, page.tagline, page.description, page.website]);

  const saveProfile = async (event) => {
    event.preventDefault(); setBusy(true);
    try {
      const result = await api(`/api/institution-pages/${encodeURIComponent(page.slug)}`, 'PUT', profileForm);
      onPageUpdate(result.page); tell(t('Profil fanpage disimpan.', 'Fanpage profile saved.'));
    } catch (error) { tell(error.message); } finally { setBusy(false); }
  };

  const editPost = (post) => { setEditingId(post.id); setPostForm({ title: post.title, body: post.body, city: post.city || '', type: post.type, publicationKind: post.publicationKind || '', category: post.category || '' }); setTab('posts'); };
  const savePost = async (event) => {
    event.preventDefault(); setBusy(true);
    const wasEditing = Boolean(editingId);
    try {
      const path = `/api/institution-pages/${encodeURIComponent(page.slug)}/posts${wasEditing ? `/${encodeURIComponent(editingId)}` : ''}`;
      const post = await api(path, wasEditing ? 'PUT' : 'POST', postForm);
      onPostChange(post, wasEditing); setEditingId(''); setPostForm({ title: '', body: '', city: page.region || '', type: 'diskusi' });
      tell(wasEditing ? t('Konten resmi diperbarui.', 'Official content updated.') : t('Konten resmi diterbitkan.', 'Official content published.'));
    } catch (error) { tell(error.message); } finally { setBusy(false); }
  };
  const removePost = async (post) => {
    if (typeof globalThis.confirm === 'function' && !globalThis.confirm(t('Hapus postingan resmi ini?', 'Delete this official post?'))) return;
    setBusy(true);
    try { await api(`/api/institution-pages/${encodeURIComponent(page.slug)}/posts/${encodeURIComponent(post.id)}`, 'DELETE'); onPostChange(post, false, true); tell(t('Postingan dihapus.', 'Post deleted.')); }
    catch (error) { tell(error.message); } finally { setBusy(false); }
  };
  const assignManager = async (event) => {
    event.preventDefault(); if (!managerUser) return; setBusy(true);
    try {
      const result = await api(`/api/institution-pages/${encodeURIComponent(page.slug)}/managers/${encodeURIComponent(managerUser)}`, 'PUT', { permissions: managerPermissions });
      setManagers((current) => [...current.filter((item) => item.id !== managerUser), { ...result.manager, name: initial.accounts?.find((item) => item.id === managerUser)?.name || managerUser, email: initial.accounts?.find((item) => item.id === managerUser)?.email || '', username: initial.accounts?.find((item) => item.id === managerUser)?.username || '' }]);
      setManagerUser(''); tell(t('Page admin diperbarui.', 'Page admin updated.'));
    } catch (error) { tell(error.message); } finally { setBusy(false); }
  };
  const removeManager = async (userId) => {
    setBusy(true);
    try { await api(`/api/institution-pages/${encodeURIComponent(page.slug)}/managers/${encodeURIComponent(userId)}`, 'DELETE'); setManagers((current) => current.filter((item) => item.id !== userId)); tell(t('Page admin dicabut.', 'Page admin removed.')); }
    catch (error) { tell(error.message); } finally { setBusy(false); }
  };
  const removeComment = async (commentId) => {
    setBusy(true);
    try {
      await api(`/api/institution-pages/${encodeURIComponent(page.slug)}/comments/${encodeURIComponent(commentId)}`, 'DELETE');
      setComments((current) => current.filter((item) => item.id !== commentId));
      tell(t('Komentar dihapus oleh pengelola.', 'Comment removed by the manager.'));
    } catch (error) { tell(error.message); } finally { setBusy(false); }
  };

  return <section ref={panelRef} className="institution-manager" role="dialog" aria-modal="true" aria-labelledby="institution-manager-title">
    <header><div><span>{t('PENGELOLAAN RESMI', 'OFFICIAL MANAGEMENT')}</span><h2 id="institution-manager-title">{page.name}</h2></div><button type="button" onClick={onClose} aria-label={t('Tutup pengelolaan', 'Close management')}><X size={21}/></button></header>
    <div className="institution-manager-notice"><ShieldCheck size={17}/><p>{initial.owner ? t('Anda owner. Anda dapat mengelola profil, konten, page admin, dan validasi lembaga.', 'You are the owner. You can manage the profile, content, page admins, and institution validation.') : t('Anda page admin. Hanya permission yang ditugaskan owner yang tersedia.', 'You are a page admin. Only the permissions assigned by the owner are available.')}</p></div>
    <nav className="institution-manager-tabs" aria-label={t('Bagian pengelolaan', 'Management sections')}>{can('posts') && <button className={tab === 'posts' ? 'active' : ''} onClick={() => setTab('posts')}>{t('Konten resmi', 'Official content')}</button>}{can('profile') && <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>{t('Profil', 'Profile')}</button>}{can('comments') && <button className={tab === 'comments' ? 'active' : ''} onClick={() => setTab('comments')}>{t('Moderasi komentar', 'Comment moderation')}</button>}{initial.owner && <button className={tab === 'managers' ? 'active' : ''} onClick={() => setTab('managers')}>{t('Page admin', 'Page admins')}</button>}</nav>
    {tab === 'profile' && can('profile') && <form className="institution-manager-form" onSubmit={saveProfile}><label className="field"><span>{t('Nama fanpage', 'Fanpage name')}</span><input required minLength={2} maxLength={120} value={profileForm.displayName} onChange={(event) => setProfileForm({ ...profileForm, displayName: event.target.value })}/></label><label className="field"><span>{t('Slug URL', 'URL slug')}</span><input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" minLength={3} maxLength={80} value={profileForm.slug} onChange={(event) => setProfileForm({ ...profileForm, slug: event.target.value })}/></label><label className="field"><span>{t('Tagline', 'Tagline')}</span><input maxLength={180} value={profileForm.tagline} onChange={(event) => setProfileForm({ ...profileForm, tagline: event.target.value })}/></label><label className="field"><span>{t('Deskripsi', 'Description')}</span><textarea rows={5} maxLength={5000} value={profileForm.description} onChange={(event) => setProfileForm({ ...profileForm, description: event.target.value })}/></label><label className="field"><span>{t('Situs resmi', 'Official website')}</span><input type="url" maxLength={1000} value={profileForm.website} onChange={(event) => setProfileForm({ ...profileForm, website: event.target.value })}/></label><button className="btn primary" disabled={busy} type="submit"><Send size={16}/>{t('Simpan profil', 'Save profile')}</button></form>}
    {tab === 'posts' && can('posts') && <div className="institution-manager-posts"><form className="institution-manager-form" onSubmit={savePost}><h3>{editingId ? t('Edit konten resmi', 'Edit official content') : t('Terbitkan konten resmi', 'Publish official content')}</h3><label className="field"><span>{t('Judul', 'Title')}</span><input required minLength={3} maxLength={120} value={postForm.title} onChange={(event) => setPostForm({ ...postForm, title: event.target.value })}/></label><label className="field"><span>{t('Isi', 'Content')}</span><textarea required minLength={3} maxLength={5000} rows={5} value={postForm.body} onChange={(event) => setPostForm({ ...postForm, body: event.target.value })}/></label><div className="institution-form-row"><label className="field"><span>{t('Lokasi', 'Location')}</span><input maxLength={100} value={postForm.city} onChange={(event) => setPostForm({ ...postForm, city: event.target.value })}/></label><label className="field"><span>{t('Jenis', 'Type')}</span><select value={postForm.type} onChange={(event) => setPostForm({ ...postForm, type: event.target.value })}><option value="diskusi">{t('Diskusi', 'Discussion')}</option><option value="tanya">{t('Tanya', 'Question')}</option><option value="panduan">{t('Panduan', 'Guide')}</option></select></label></div><label className="field"><span>{t('Jenis konten','Content classification')}</span><select value={postForm.publicationKind || ''} onChange={(event) => setPostForm({ ...postForm, publicationKind: event.target.value })}><option value="">{t('Konten lembaga','Institution content')}</option><option value="pengumuman">{t('Pengumuman resmi','Official announcement')}</option></select></label>{postForm.publicationKind === 'pengumuman' && <label className="field"><span>{t('Kategori bidang ilmu','Field of study')}</span><select required value={postForm.category || ''} onChange={(event) => setPostForm({ ...postForm, category: event.target.value })}><option value="">{t('Pilih kategori','Choose category')}</option>{COMMUNITY_CATEGORIES.map(([id,label,en]) => <option key={id} value={id}>{t(label,en)}</option>)}</select></label>}<div className="institution-form-actions"><button className="btn primary" disabled={busy} type="submit"><Send size={16}/>{editingId ? t('Simpan perubahan', 'Save changes') : t('Terbitkan', 'Publish')}</button>{editingId && <button className="btn secondary" type="button" onClick={() => { setEditingId(''); setPostForm({ title: '', body: '', city: page.region || '', type: 'diskusi' }); }}>{t('Batal', 'Cancel')}</button>}</div></form><div className="institution-manage-list">{(initial.posts || []).map((post) => <article key={post.id}><div><b>{post.publicationKind === 'pengumuman' ? `${t('Pengumuman resmi','Official announcement')} · ` : ''}{post.title}</b><p>{post.body}</p></div><div><button type="button" onClick={() => editPost(post)} aria-label={`${t('Edit', 'Edit')} ${post.title}`}><Edit3 size={16}/></button><button type="button" onClick={() => removePost(post)} aria-label={`${t('Hapus', 'Delete')} ${post.title}`}><Trash2 size={16}/></button></div></article>)}</div></div>}
    {tab === 'comments' && can('comments') && <div className="institution-manager-form"><h3>{t('Moderasi komentar', 'Comment moderation')}</h3><p className="institution-prep-disclaimer">{t('Hanya owner atau page admin dengan permission komentar yang dapat menghapus komentar.', 'Only the owner or a page admin with comment permission can remove comments.')}</p><div className="institution-manager-list">{comments.length ? comments.map((comment) => <article key={comment.id}><MessageCircle size={18}/><div><b>{comment.postTitle}</b><small>{comment.author} · {comment.date}</small><p>{comment.text}</p></div><button type="button" className="btn danger" disabled={busy} onClick={() => removeComment(comment.id)}>{t('Hapus', 'Delete')}</button></article>) : <p>{t('Belum ada komentar.', 'No comments yet.')}</p>}</div></div>}
    {tab === 'managers' && initial.owner && <div className="institution-manager-form"><h3>{t('Kelola page admin', 'Manage page admins')}</h3><p className="institution-prep-disclaimer">{t('Page admin tidak mendapat akses owner atau validasi platform. Owner tetap satu-satunya superuser.', 'Page admins do not receive owner access or platform validation. The owner remains the sole superuser.')}</p><form onSubmit={assignManager} className="institution-manager-assign"><label className="field"><span>{t('Akun', 'Account')}</span><select required value={managerUser} onChange={(event) => { setManagerUser(event.target.value); const manager = managers.find((item) => item.id === event.target.value); setManagerPermissions(manager?.permissions?.length ? manager.permissions : ['posts']); }}><option value="">{t('Pilih akun', 'Choose an account')}</option>{(initial.accounts || []).map((account) => <option key={account.id} value={account.id}>{account.name} · {account.email}</option>)}</select></label><fieldset><legend>{t('Permission', 'Permissions')}</legend>{Object.entries(PERMISSION_LABELS).map(([id, [idLabel, enLabel]]) => <label key={id}><input type="checkbox" checked={managerPermissions.includes(id)} onChange={(event) => setManagerPermissions((current) => event.target.checked ? [...current, id] : current.filter((item) => item !== id))}/><span>{t(idLabel, enLabel)}</span></label>)}</fieldset><button className="btn primary" disabled={busy || !managerUser || !managerPermissions.length} type="submit">{t('Simpan page admin', 'Save page admin')}</button></form><div className="institution-manager-list">{managers.map((manager) => <article key={manager.id}><UserRound size={18}/><div><b>{manager.name}</b><small>{manager.email}</small><p>{manager.permissions.map((permission) => t(PERMISSION_LABELS[permission]?.[0] || permission, PERMISSION_LABELS[permission]?.[1] || permission)).join(' · ')}</p></div><button type="button" className="btn danger" disabled={busy} onClick={() => removeManager(manager.id)}>{t('Cabut', 'Remove')}</button></article>)}</div></div>}
  </section>;
}

function InstitutionDetail({ slug, postId }) {
  const { data, t, tell, open } = usePFI();
  const [page, setPage] = useState(null);
  const [posts, setPosts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [commentPostId, setCommentPostId] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [manageOpen, setManageOpen] = useState(false);
  const [manageData, setManageData] = useState(null);
  const [manageLoading, setManageLoading] = useState(false);

  const loadPage = useCallback(async (cursor = '', append = false) => {
    setLoading(true); setError('');
    try {
      const query = new URLSearchParams({ limit: '20' }); if (cursor) query.set('before', cursor);
      const result = await api(`/api/institution-pages/${encodeURIComponent(slug)}?${query}`);
      setPage(result.page); setPosts((current) => append ? [...current, ...(result.posts || [])] : (result.posts || [])); setNextCursor(result.nextCursor || null);
    } catch (reason) { if (!append) setError(reason.message || t('Fanpage gagal dimuat.', 'The fanpage could not be loaded.')); }
    finally { setLoading(false); }
  }, [slug, data.account?.id, data.lang]);

  useEffect(() => { setPage(null); setPosts([]); setManageOpen(false); setManageData(null); loadPage(); }, [loadPage]);

  const share = async (post = null) => {
    if (!page) return;
    shareMessage(await shareInstitutionPage(page, post), t, tell);
  };
  const like = async (post) => {
    if (!data.account) { open('auth'); return; }
    if (busyId) return; setBusyId(post.id);
    try {
      const updated = await api(`/api/posts/${encodeURIComponent(post.id)}/like`, 'POST', { liked: !post.liked });
      setPosts((current) => current.map((item) => item.id === updated.id ? { ...item, ...updated, comments: updated.comments === undefined ? item.comments : updated.comments } : item));
    } catch (reason) { tell(reason.message || t('Like gagal disimpan.', 'Could not save the like.')); }
    finally { setBusyId(''); }
  };
  const openManage = async () => {
    if (!data.account) { open('auth'); return; }
    setManageLoading(true);
    try { const result = await api(`/api/institution-pages/${encodeURIComponent(slug)}/manage`); setManageData({ ...result, posts }); setManageOpen(true); }
    catch (reason) { tell(reason.message || t('Anda tidak memiliki akses pengelolaan.', 'You do not have management access.')); }
    finally { setManageLoading(false); }
  };
  const postChanged = (post, updated, deleted = false) => {
    setPosts((current) => deleted ? current.filter((item) => item.id !== post.id) : updated ? current.map((item) => item.id === post.id ? { ...item, ...post } : item) : [post, ...current.filter((item) => item.id !== post.id)]);
    setManageData((current) => current ? { ...current, posts: deleted ? current.posts.filter((item) => item.id !== post.id) : updated ? current.posts.map((item) => item.id === post.id ? { ...item, ...post } : item) : [post, ...current.posts] } : current);
  };

  if (postId) {
    if (loading && !page) return <Loading label={t('Memuat postingan…', 'Loading post…')}/>;
    if (error && !page) return <div className="community-state empty" role="alert"><b>{t('Fanpage tidak ditemukan', 'Fanpage not found')}</b><p>{error}</p><button className="btn secondary" onClick={() => go('lembaga')}>{t('Kembali ke directory', 'Back to directory')}</button></div>;
    return <PostDetail postId={postId} backTo={`lembaga/${slug}`} backLabel={t('Kembali ke fanpage', 'Back to fanpage')} shareUrl={institutionPageUrl(page || { slug }, { id: postId })} source={page || null}/>;
  }

  if (loading && !page) return <Loading label={t('Memuat fanpage…', 'Loading fanpage…')}/>;
  if (error && !page) return <div className="community-state empty" role="alert"><Building2 size={30}/><b>{t('Fanpage tidak ditemukan', 'Fanpage not found')}</b><p>{error}</p><button className="btn secondary" onClick={() => go('lembaga')}>{t('Kembali ke directory', 'Back to directory')}</button></div>;
  if (!page) return null;

  return <div className="page-wrap institution-page community-page community-social-page institution-detail page-enter">
    <button type="button" className="community-back" onClick={() => go('lembaga')}><ArrowLeft size={18}/>{t('Kembali ke directory', 'Back to directory')}</button>
    <section className="institution-cover">{page.coverUrl && <img src={page.coverUrl} alt="" aria-hidden="true"/>}<div className="institution-cover-shade"/><div className="institution-cover-content"><span className="institution-avatar large">{initials(page.name)}</span><div><div className="eyebrow"><i/> {t('HALAMAN RESMI LEMBAGA', 'OFFICIAL INSTITUTION PAGE')}</div><h1>{page.name}</h1><p>{page.tagline || page.description}</p><div className="institution-cover-meta"><span><MapPin size={14}/>{page.region || '—'}</span><span><CheckCircle2 size={14}/>{t('Mitra resmi PFI', 'Official PFI partner')}</span></div></div></div></section>
    <section className="institution-detail-toolbar"><div><b>{t('Tentang lembaga', 'About the institution')}</b><p>{page.description || t('Belum ada deskripsi.', 'No description yet.')}</p>{page.website && <a href={page.website} target="_blank" rel="noreferrer"><Globe size={15}/>{t('Situs resmi', 'Official website')}</a>}</div><div><button type="button" className="btn secondary" onClick={() => share()}><Share2 size={16}/>{t('Bagikan halaman', 'Share page')}</button><button type="button" className="btn secondary" onClick={openManage} disabled={manageLoading}><ShieldCheck size={16}/>{manageLoading ? t('Memuat…', 'Loading…') : t('Kelola', 'Manage')}</button></div></section>
    {manageOpen && manageData && <ManagerPanel page={page} initial={manageData} onClose={() => setManageOpen(false)} onPageUpdate={setPage} onPostChange={postChanged} tell={tell}/>}
    <section className="institution-feed-head"><div><span>{t('KONTEN RESMI', 'OFFICIAL CONTENT')}</span><h2>{t('Beranda lembaga', 'Institution feed')}</h2></div><small>{posts.length} {t('postingan', 'posts')}</small></section>
    {posts.length ? <div className="community-feed institution-feed">{posts.map((post) => <PostCard key={post.id} post={post} source={page} onLike={like} onComments={(item) => setCommentPostId(item.id)} onShare={(item) => share(item)} busy={busyId === post.id}/>)}</div> : <div className="community-state empty"><MessageCircle size={30}/><b>{t('Belum ada konten resmi', 'No official content yet')}</b><p>{t('Konten akan diterbitkan oleh owner atau page admin lembaga.', 'Content will be published by the owner or an institution page admin.')}</p></div>}
    {nextCursor && <button type="button" className="btn secondary institution-load-more" onClick={() => loadPage(nextCursor, true)} disabled={loading}>{loading ? t('Memuat…', 'Loading…') : t('Muat postingan lebih banyak', 'Load more posts')}</button>}
    {!data.account && <p className="institution-guest-note"><Heart size={15}/>{t('Anda dapat membaca dan membagikan. Masuk untuk menyukai dan berkomentar.', 'You can read and share. Sign in to like and comment.')}</p>}
    {commentPostId && <div className="community-comment-sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setCommentPostId(null); }}><section className="community-comment-sheet" role="dialog" aria-modal="true" aria-labelledby="institution-comment-title"><header className="community-comment-sheet-header"><div><span>{t('PERCAKAPAN', 'CONVERSATION')}</span><h2 id="institution-comment-title">{t('Komentar', 'Comments')}</h2></div><button type="button" onClick={() => setCommentPostId(null)} aria-label={t('Tutup komentar', 'Close comments')}><X size={21}/></button></header><PostDetail postId={commentPostId} inSheet onClose={() => setCommentPostId(null)} shareUrl={institutionPageUrl(page, { id: commentPostId })} source={page}/></section></div>}
  </div>;
}

export function LembagaOwner() {
  const { data, t, tell, open } = usePFI();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const owner = data.account?.role === 'owner';
  const load = useCallback(async () => {
    if (!owner) { setLoading(false); return; }
    setLoading(true); setError('');
    try { setDashboard(await api('/api/institution-owner')); }
    catch (reason) { setError(reason.message || t('Dashboard owner gagal dimuat.', 'The owner dashboard could not be loaded.')); }
    finally { setLoading(false); }
  }, [owner, data.lang]);
  useEffect(() => { load(); }, [load]);
  if (!owner) return <div className="page-wrap"><section className="card"><div className="card-body"><ShieldCheck size={28}/><h1>{t('Akses owner terbatas', 'Owner access restricted')}</h1><p>{t('Hanya owner/superuser yang dapat membuka dashboard ini. Page admin tidak memiliki akses owner.', 'Only the owner/superuser can open this dashboard. Page admins do not have owner access.')}</p>{!data.account && <button type="button" className="btn primary" onClick={() => open('auth')}>{t('Masuk', 'Sign in')}</button>}</div></section></div>;
  return <div className="page-wrap institution-page community-page community-social-page institution-owner-page page-enter"><header className="policy-hero"><div className="policy-hero-icon"><ShieldCheck size={23}/></div><div className="eyebrow"><i/> {t('SUPERUSER PFI', 'PFI SUPERUSER')}</div><h1>{t('Dashboard Owner Lembaga', 'Institution Owner Dashboard')}</h1><p>{t('Kelola fanpage, page admin, dan tinjauan pengajuan lembaga. Owner memiliki akses penuh; page admin tetap terbatas.', 'Manage fanpages, page admins, and institution application reviews. The owner has full access; page admins remain restricted.')}</p></header><div className="institution-owner-actions"><button type="button" className="btn primary" onClick={() => go('validasi-lembaga')}><CheckCircle2 size={17}/>{t('Tinjau pengajuan lembaga', 'Review institution applications')}</button><button type="button" className="btn secondary" onClick={() => go('lembaga')}><Building2 size={17}/>{t('Lihat directory', 'View directory')}</button></div>{loading ? <Loading label={t('Memuat dashboard…', 'Loading dashboard…')}/> : error ? <div className="policy-boundary" role="alert"><p>{error}</p><button type="button" className="btn secondary" onClick={load}>{t('Coba lagi', 'Try again')}</button></div> : dashboard && <><section className="institution-owner-section"><div className="validation-toolbar"><b>{t('Fanpage lembaga', 'Institution fanpages')} · {dashboard.pages.length}</b></div><div className="institution-owner-grid">{dashboard.pages.map((page) => <article className="card" key={page.id}><div className="institution-card-top"><span className="institution-avatar">{initials(page.name)}</span><span className={`pill ${page.status === 'active' ? 'verified' : 'pending'}`}>{page.status}</span></div><h2>{page.name}</h2><p>{page.slug ? `/lembaga/${page.slug}` : t('Fanpage belum dibuat', 'Fanpage not created')}</p><small>{page.managerCount} {t('page admin', 'page admins')}</small><div>{page.slug && <button type="button" className="btn secondary" onClick={() => go(`lembaga/${page.slug}`)}>{t('Buka fanpage', 'Open fanpage')}</button>}</div></article>)}</div></section><section className="institution-owner-section"><div className="validation-toolbar"><b>{t('Pengajuan menunggu owner/reviewer', 'Applications waiting for owner/reviewer')} · {dashboard.applications.length}</b></div>{dashboard.applications.length ? <div className="validation-list">{dashboard.applications.map((item) => <article className="card validation-card" key={item.id}><div className="validation-card-head"><div><div className="eyebrow">{t('PENGAJUAN LEMBAGA', 'INSTITUTION APPLICATION')}</div><h2>{item.institution_name}</h2></div><span className="pill pending">{item.status}</span></div><p>{item.applicant_name} · {item.applicant_email}</p><button type="button" className="btn primary" onClick={() => go('validasi-lembaga')}>{t('Buka antrean validasi', 'Open validation queue')}</button></article>)}</div> : <div className="card"><div className="card-body">{t('Tidak ada pengajuan yang menunggu.', 'No applications are waiting.')}</div></div>}</section></>}</div>;
}

export default function LembagaFalaq() {
  const { route } = usePFI();
  const parts = String(route || '').split('/').filter(Boolean);
  if (parts[0] === 'lembaga-owner') return <LembagaOwner/>;
  if (parts[0] === 'lembaga' && parts[1]) return <InstitutionDetail slug={parts[1]} postId={parts[2] || ''}/>;
  return <InstitutionDirectory/>;
}
