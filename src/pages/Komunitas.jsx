/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useEffect, useMemo, useState } from 'react';
import { usePFI, go } from '../state.jsx';
import { api, offlineStore, offlineGet } from '../lib/api.js';
import { observationTimestamp, toLocalInputValue, zoneForOffset } from '../lib/community.js';
import GroupManager from '../components/GroupManager.jsx';
import {
  ArrowLeft, Camera, CheckCircle2, ChevronRight, FileText, Heart,
  HelpCircle, MapPin, MessageCircle, Plus, Search, Send, Telescope, UsersRound, X,
} from 'lucide-react';

const TABS = [
  { id: 'semua', label: 'Semua', en: 'All', icon: UsersRound },
  { id: 'diskusi', label: 'Diskusi', en: 'Discussions', icon: MessageCircle },
  { id: 'tanya', label: 'Tanya', en: 'Questions', icon: HelpCircle },
  { id: 'rukyat', label: 'Rukyat', en: 'Rukyat', icon: Telescope },
];

const TYPE_INFO = {
  diskusi: { label: 'Diskusi', en: 'Discussion', icon: MessageCircle },
  tanya: { label: 'Tanya', en: 'Question', icon: HelpCircle },
  rukyat: { label: 'Rukyat', en: 'Rukyat', icon: Telescope },
  panduan: { label: 'Panduan', en: 'Guide', icon: FileText },
};

function typeInfo(type) {
  return TYPE_INFO[type] || TYPE_INFO.diskusi;
}

function initials(author) {
  return String(author || 'PFI').split(' ').filter(Boolean).map((word) => word[0]).join('').slice(0, 2) || '?';
}

function formatDate(value, lang) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  try {
    return date.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  } catch { return '—'; }
}

function formatDateTime(value, lang) {
  if (!value) return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  try {
    return date.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', {
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch { return '—'; }
}

function ObservationDetails({ post }) {
  const { t, lang } = usePFI();
  const latitude = post.latitude ?? post.lat;
  const longitude = post.longitude ?? post.lon;
  const visibility = post.visibility ?? post.result;
  const rows = [
    [t('Waktu pengamatan', 'Observation time'), post.observedAt ? formatDateTime(post.observedAt, lang) : ''],
    [t('Zona waktu', 'Time zone'), post.timeZone ? `${post.timeZone}${post.utcOffsetMinutes !== undefined ? ` (UTC${post.utcOffsetMinutes >= 0 ? '+' : ''}${post.utcOffsetMinutes / 60})` : ''}` : post.offset !== undefined ? `UTC+${post.offset}` : ''],
    [t('Koordinat', 'Coordinates'), latitude !== undefined && longitude !== undefined ? `${latitude}°, ${longitude}°` : ''],
    [t('Akurasi koordinat', 'Coordinate accuracy'), post.accuracyMeters !== null && post.accuracyMeters !== undefined && post.accuracyMeters !== '' ? `${post.accuracyMeters} m` : ''],
    [t('Instrumen', 'Instrument'), post.instrument || ''],
    [t('Cuaca', 'Weather'), post.weather || ''],
    [t('Hasil', 'Result'), visibility || ''],
    [t('Elevasi', 'Elevation'), post.elevation !== null && post.elevation !== undefined && post.elevation !== '' ? `${post.elevation} m` : ''],
  ].filter(([, value]) => value !== '' && value !== null && value !== undefined);
  if (!rows.length) return null;
  return <dl className="community-observation">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function PostContent({ post, detail = false }) {
  const { t, lang } = usePFI();
  const info = typeInfo(post.type);
  const TypeIcon = info.icon;
  return <>
    <header className="community-post-header">
      <div className="avatar" aria-hidden="true">{initials(post.author)}</div>
      <div className="community-author">
        <b>{post.author || t('Pengamat', 'Observer')}</b>
        <span><MapPin size={12}/>{post.city || '—'}<i/>{formatDate(post.date, lang)}</span>
      </div>
      <span className="community-kind"><TypeIcon size={13}/>{t(info.label, info.en)}</span>
    </header>
    {post.photo && <img className="community-post-photo" src={post.photo} alt={t('Foto laporan rukyat', 'Observation report photo')} loading={detail ? 'eager' : 'lazy'}/>}
    <div className="community-post-body">
      {post.title && post.title !== post.body && <h3>{post.title}</h3>}
      <p>{post.body}</p>
      <ObservationDetails post={post}/>
      {detail && post.reviewNote && <div className="community-review-note"><b>{t('Catatan peninjau', 'Reviewer note')}</b><p>{post.reviewNote}</p></div>}
    </div>
  </>;
}

function PostCard({ post, onLike, onOpen, busy }) {
  const { data, t, open } = usePFI();
  const like = () => {
    if (!data.account) { open('auth'); return; }
    onLike(post);
  };
  return <article className={`community-post ${post.type}`}>
    <PostContent post={post}/>
    <footer className="community-post-footer">
      <div>{post.status === 'verified' ? <span className="post-status verified"><CheckCircle2 size={13}/>{t('Terverifikasi', 'Verified')}</span> : post.type === 'ruyat' ? <span className="post-status pending">{t('Dalam tinjauan', 'Under review')}</span> : null}</div>
      <div className="community-post-actions">
        <button type="button" className={post.liked ? 'liked' : ''} aria-pressed={Boolean(post.liked)} aria-label={t('Sukai kiriman', 'Like post')} onClick={like} disabled={busy}><Heart size={17} fill={post.liked ? 'currentColor' : 'none'}/><span>{post.likes || 0}</span></button>
        <button type="button" aria-label={t('Buka komentar', 'Open comments')} onClick={() => onOpen(post)}><MessageCircle size={17}/><span>{post.comments?.length || 0}</span></button>
        <button type="button" className="community-open-post" onClick={() => onOpen(post)}>{t('Buka', 'Open')}<ChevronRight size={15}/></button>
      </div>
    </footer>
  </article>;
}

export function PostDetail({ postId }) {
  const { data, t, lang, tell, update, open } = usePFI();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setPost(null);
    (async () => {
      try {
        const value = await api(`/api/posts/${encodeURIComponent(postId)}`);
        if (!cancelled) setPost(value);
      } catch (e) {
        const cached = await offlineGet('posts', postId);
        if (!cancelled) {
          if (cached) setPost(cached);
          else setError(e?.message || t('Kiriman tidak dapat dimuat.', 'The post could not be loaded.'));
        }
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [postId, data.account?.id]);

  const applyPost = (next) => {
    setPost(next);
    update((current) => {
      const posts = Array.isArray(current.posts) ? current.posts : [];
      const exists = posts.some((item) => item.id === next.id);
      return { posts: exists ? posts.map((item) => item.id === next.id ? next : item) : [next, ...posts] };
    });
  };

  const like = async () => {
    if (!data.account) { open('auth'); return; }
    if (busy || !post) return;
    setBusy(true);
    try { applyPost(await api(`/api/posts/${encodeURIComponent(post.id)}/like`, 'POST', { liked: !post.liked })); }
    catch (e) { tell(e.message || t('Like gagal disimpan.', 'Could not save the like.')); }
    finally { setBusy(false); }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    if (!data.account) { open('auth'); return; }
    if (busy || !post || !comment.trim()) return;
    setBusy(true);
    try {
      applyPost(await api(`/api/posts/${encodeURIComponent(post.id)}/comments`, 'POST', { text: comment.trim() }));
      setComment(''); tell(t('Komentar ditambahkan.', 'Comment added.'));
    } catch (e) { tell(e.message || t('Komentar gagal ditambahkan.', 'Could not add the comment.')); }
    finally { setBusy(false); }
  };

  return <div className="page-wrap community-page post-detail-page page-enter">
    <button type="button" className="community-back" onClick={() => go('komunitas')}><ArrowLeft size={18}/>{t('Kembali ke Komunitas', 'Back to Community')}</button>
    {loading ? <div className="community-state"><span className="loading-orbit"/><b>{t('Memuat kiriman…', 'Loading post…')}</b></div> : error ? <div className="community-state empty" role="alert"><MessageCircle size={30}/><b>{t('Kiriman tidak ditemukan', 'Post not found')}</b><p>{error}</p><button className="btn secondary" onClick={() => go('komunitas')}>{t('Kembali ke linimasa', 'Back to timeline')}</button></div> : post && <>
      <article className={`community-post community-post-detail ${post.type}`}><PostContent post={post} detail/></article>
      <section className="community-detail-actions" aria-label={t('Interaksi kiriman', 'Post interactions')}>
        <button type="button" className={post.liked ? 'liked' : ''} aria-pressed={Boolean(post.liked)} onClick={like} disabled={busy}><Heart size={19} fill={post.liked ? 'currentColor' : 'none'}/>{post.likes || 0} {t('suka', 'likes')}</button>
        <span><MessageCircle size={19}/>{post.comments?.length || 0} {t('komentar', 'comments')}</span>
        {post.status === 'verified' && <span className="post-status verified"><CheckCircle2 size={14}/>{t('Terverifikasi', 'Verified')}</span>}
      </section>
      <section className="community-comments" aria-labelledby="community-comments-title">
        <header><div><span>{t('PERCAKAPAN', 'CONVERSATION')}</span><h2 id="community-comments-title">{t('Komentar', 'Comments')}</h2></div><MessageCircle size={21}/></header>
        <div className="community-comment-list">
          {post.comments?.length ? post.comments.map((item) => <article key={item.id}><div className="avatar small" aria-hidden="true">{initials(item.author)}</div><div><b>{item.author || t('Pengamat', 'Observer')}</b><small>{formatDateTime(item.date, lang)}</small><p>{item.text}</p></div></article>) : <p className="community-comments-empty">{t('Belum ada komentar. Mulai percakapan yang bermanfaat.', 'No comments yet. Start a useful conversation.')}</p>}
        </div>
        <form className="community-comment-form" onSubmit={submitComment}>
          <label htmlFor="new-comment">{t('Tulis komentar', 'Write a comment')}</label>
          <textarea id="new-comment" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1400} rows={3} placeholder={t('Bagikan tanggapan atau pertanyaan…', 'Share a response or question…')}/>
          <div><small>{comment.length}/1400</small><button type="submit" className="btn primary" disabled={busy || !comment.trim()}><Send size={16}/>{busy ? t('Mengirim…', 'Sending…') : t('Kirim komentar', 'Send comment')}</button></div>
        </form>
      </section>
    </>}
  </div>;
}

function blankRukyat(loc) {
  return {
    lat: loc.lat ?? '', lon: loc.lon ?? '', instrument: '', weather: '', result: 'Tidak terlihat',
    observedAt: toLocalInputValue(new Date(), loc.offset), photo: null,
  };
}

function photoDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Foto tidak dapat dibaca.'));
    reader.readAsDataURL(file);
  });
}

function CommunityFeed() {
  const { data, t, tell, loc, update, open } = usePFI();
  const [tab, setTab] = useState('semua');
  const [query, setQuery] = useState('');
  const [posts, setPosts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showComposer, setShowComposer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [newPost, setNewPost] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [postType, setPostType] = useState('diskusi');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [rukyat, setRukyat] = useState(() => blankRukyat(loc));

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setLoadError('');
    (async () => {
      try {
        const response = await api('/api/posts');
        const value = Array.isArray(response) ? response : [];
        await offlineStore('posts', value);
        if (!cancelled) setPosts(value);
      } catch (e) {
        const cached = await offlineGet('posts');
        if (!cancelled) {
          setPosts(Array.isArray(cached) ? cached : []);
          setLoadError(e?.message || t('Linimasa gagal dimuat.', 'Timeline could not be loaded.'));
        }
      } finally { if (!cancelled) setLoading(false); }
      try {
        const response = await api('/api/groups');
        if (!cancelled) setGroups(Array.isArray(response) ? response : []);
      } catch { /* Group selection is optional; the feed still works. */ }
    })();
    return () => { cancelled = true; };
  }, [data.account?.id, reloadKey]);

  useEffect(() => {
    if (!showComposer) return undefined;
    const escape = (event) => { if (event.key === 'Escape' && !submitting) setShowComposer(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [showComposer, submitting]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return posts.filter((post) => {
      if (tab !== 'semua' && post.type !== tab) return false;
      if (!needle) return true;
      return [post.title, post.body, post.author, post.city].some((value) => String(value || '').toLocaleLowerCase().includes(needle));
    });
  }, [posts, tab, query]);

  const openComposer = (type = 'diskusi') => {
    setPostType(type); setComposerError('');
    if (type === 'ruyat') setRukyat(blankRukyat(loc));
    setShowComposer(true);
  };

  const createPost = async (event) => {
    event.preventDefault();
    if (!newPost.trim() || submitting) return;
    setSubmitting(true); setComposerError('');
    try {
      const payload = {
        type: postType,
        title: newPostTitle.trim() || newPost.trim().slice(0, 60),
        body: newPost.trim(), city: loc.city,
        ...(selectedGroup ? { groupId: selectedGroup, group: selectedGroup } : {}),
      };
      if (payload.title.length < 3) throw new Error(t('Judul harus minimal 3 karakter.', 'The title must be at least 3 characters.'));
      if (postType === 'ruyat') {
        const zone = zoneForOffset(loc.offset);
        if (!zone) throw new Error(t('Laporan rukyat saat ini memerlukan lokasi dengan zona WIB, WITA, atau WIT.', 'Observation reports currently require a WIB, WITA, or WIT location.'));
        const time = observationTimestamp(rukyat.observedAt, loc.offset);
        payload.details = {
          latitude: Number(rukyat.lat), longitude: Number(rukyat.lon), observedAt: time.observedAt,
          timeZone: time.timeZone, utcOffsetMinutes: time.utcOffsetMinutes,
          instrument: rukyat.instrument, weather: rukyat.weather,
          visibility: rukyat.result, elevation: loc.elev === '' ? null : Number(loc.elev), accuracyMeters: null,
        };
        // Legacy Express accepts these aliases as well as the Workers payload.
        Object.assign(payload, {
          lat: Number(rukyat.lat), lon: Number(rukyat.lon), observedAt: time.observedAt,
          offset: Number(loc.offset), instrument: rukyat.instrument, weather: rukyat.weather, result: rukyat.result,
          // The legacy API stores the photo during creation; the Worker API
          // uses the multipart endpoint below. Extra JSON is ignored by Worker.
          photo: await photoDataUrl(rukyat.photo),
        });
      }
      const created = await api('/api/posts', 'POST', payload);
      let photoWarning = '';
      if (postType === 'ruyat' && rukyat.photo && !created.photo) {
        const upload = new FormData(); upload.append('photo', rukyat.photo);
        try { await api(`/api/posts/${created.id}/photo`, 'POST', upload); }
        catch (photoError) { photoWarning = `${t('Laporan tersimpan, tetapi foto gagal diunggah: ', 'Report saved, but photo upload failed: ')}${photoError.message}`; }
      }
      setNewPost(''); setNewPostTitle(''); setSelectedGroup(''); setRukyat(blankRukyat(loc));
      setTab(postType === 'ruyat' ? 'ruyat' : postType === 'tanya' ? 'tanya' : 'diskusi');
      const next = [created, ...posts.filter((post) => post.id !== created.id)];
      setPosts(next); update({ posts: next }); await offlineStore('posts', next);
      try {
        const latest = await api('/api/posts');
        if (Array.isArray(latest)) {
          const merged = latest.some((post) => post.id === created.id) ? latest : [created, ...latest];
          setPosts(merged); update({ posts: merged }); await offlineStore('posts', merged);
        }
      } catch { /* The authoritative 201 response is already visible. */ }
      setShowComposer(false);
      tell(photoWarning || t('Postingan berhasil dibuat.', 'Post created.'));
    } catch (e) {
      const message = e.message || t('Gagal membuat postingan.', 'Could not create the post.');
      setComposerError(message); tell(message);
    } finally { setSubmitting(false); }
  };

  const likePost = async (post) => {
    if (busyId) return;
    setBusyId(post.id);
    try {
      const updated = await api(`/api/posts/${encodeURIComponent(post.id)}/like`, 'POST', { liked: !post.liked });
      const next = posts.map((item) => item.id === updated.id ? updated : item);
      setPosts(next); update({ posts: next }); await offlineStore('posts', next);
    } catch (e) { tell(e.message || t('Like gagal disimpan.', 'Could not save the like.')); }
    finally { setBusyId(''); }
  };

  const openPost = (post) => go(`komunitas/${post.id}`);
  const canChooseGroup = groups.filter((group) => data.account?.role === 'admin' || data.groups?.includes(group.id));

  return <div className="page-wrap community-page page-enter">
    <section className="community-hero">
      <div><div className="eyebrow"><i /> {t('RUANG PENGAMAT', 'OBSERVER SPACE')}</div><h1>{t('Komunitas Falaq', 'Falaq Community')}</h1><p>{t('Diskusi, pertanyaan, catatan lapangan, dan laporan rukyat dari pengamat di seluruh Indonesia.', 'Discussions, questions, field notes, and crescent reports from observers across Indonesia.')}</p></div>
      <div className="community-summary" aria-label={t('Ringkasan komunitas', 'Community summary')}><span><b>{posts.length}</b>{t('kiriman', 'posts')}</span><span><b>{posts.filter((post) => post.type === 'rukyat').length}</b>{t('laporan rukyat', 'reports')}</span></div>
    </section>

    <GroupManager />

    <section className="community-controls" aria-label={t('Pencarian dan filter kiriman', 'Post search and filters')}>
      <label className="community-search"><Search size={18}/><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Cari kiriman, pengamat, atau lokasi…', 'Search posts, observers, or locations…')} aria-label={t('Cari kiriman', 'Search posts')}/>{query && <button type="button" onClick={() => setQuery('')} aria-label={t('Hapus pencarian', 'Clear search')}><X size={16}/></button>}</label>
      <div className="community-tabs" role="tablist" aria-label={t('Filter kiriman', 'Post filters')}>{TABS.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}><item.icon size={16}/>{t(item.label, item.en)}<small>{item.id === 'semua' ? posts.length : posts.filter((post) => post.type === item.id).length}</small></button>)}</div>
    </section>

    {showComposer && <div className="community-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setShowComposer(false); }}>
      <section className="community-compose-card" role="dialog" aria-modal="true" aria-labelledby="community-composer-title">
        <header><div><span>{t('KIRIMAN BARU', 'NEW POST')}</span><h2 id="community-composer-title">{postType === 'ruyat' ? t('Laporan pengamatan', 'Observation report') : postType === 'tanya' ? t('Ajukan pertanyaan', 'Ask a question') : t('Mulai diskusi', 'Start a discussion')}</h2></div><button type="button" onClick={() => setShowComposer(false)} disabled={submitting} aria-label={t('Tutup composer', 'Close composer')}><X size={21}/></button></header>
        <form onSubmit={createPost} className="community-composer">
          <div className="community-type-picker">{[
            ['diskusi', 'Diskusi', 'Discussion', MessageCircle], ['tanya', 'Tanya', 'Question', HelpCircle], ['ruyat', 'Laporan Rukyat', 'Crescent report', Telescope],
          ].map(([id, label, en, Icon]) => <button key={id} type="button" className={postType === id ? 'active' : ''} aria-pressed={postType === id} onClick={() => { setPostType(id); setComposerError(''); }}><Icon size={17}/>{t(label, en)}</button>)}</div>
          <div className="field community-title"><label htmlFor="post-title">{t('Judul (opsional)', 'Title (optional)')}</label><input id="post-title" value={newPostTitle} onChange={(event) => setNewPostTitle(event.target.value)} maxLength={120} placeholder={t('Ringkas topik kiriman', 'Summarize the topic')}/></div>
          <div className="field community-notes"><label htmlFor="post-body">{t('Apa yang ingin Anda bagikan?', 'What would you like to share?')}</label><textarea id="post-body" autoFocus value={newPost} onChange={(event) => setNewPost(event.target.value)} placeholder={t('Tuliskan catatan secara jelas dan bermanfaat…', 'Write a clear and useful note…')} minLength={3} maxLength={4000} required rows={4}/><small className="field-hint">{newPost.length}/4000</small></div>
          {canChooseGroup.length > 0 && <div className="field"><label htmlFor="post-group">{t('Kelompok (opsional)', 'Group (optional)')}</label><select id="post-group" value={selectedGroup} onChange={(event) => setSelectedGroup(event.target.value)}><option value="">{t('Tanpa kelompok', 'No group')}</option>{canChooseGroup.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></div>}
          {postType === 'ruyat' && <div className="rukyat-form-grid">
            <div className="field"><label htmlFor="rukyat-lat">Latitude</label><input id="ruyat-lat" type="number" step="any" min="-90" max="90" value={rukyat.lat} onChange={(event) => setRukyat({ ...rukyat, lat: event.target.value })} required/></div>
            <div className="field"><label htmlFor="rukyat-lon">Longitude</label><input id="ruyat-lon" type="number" step="any" min="-180" max="180" value={rukyat.lon} onChange={(event) => setRukyat({ ...rukyat, lon: event.target.value })} required/></div>
            <div className="field"><label htmlFor="rukyat-time">{t('Waktu pengamatan', 'Observation time')}</label><input id="ruyat-time" type="datetime-local" value={rukyat.observedAt} onChange={(event) => setRukyat({ ...rukyat, observedAt: event.target.value })} required/></div>
            <div className="field"><label htmlFor="rukyat-tool">{t('Instrumen', 'Instrument')}</label><input id="ruyat-tool" value={rukyat.instrument} onChange={(event) => setRukyat({ ...rukyat, instrument: event.target.value })} minLength={2} maxLength={180} required placeholder={t('Teleskop/binokular', 'Telescope/binoculars')}/></div>
            <div className="field"><label htmlFor="rukyat-weather">{t('Cuaca', 'Weather')}</label><input id="ruyat-weather" value={rukyat.weather} onChange={(event) => setRukyat({ ...rukyat, weather: event.target.value })} minLength={2} maxLength={100} required placeholder={t('Cerah, berawan…', 'Clear, cloudy…')}/></div>
            <div className="field"><label htmlFor="rukyat-result">{t('Hasil', 'Result')}</label><select id="ruyat-result" value={rukyat.result} onChange={(event) => setRukyat({ ...rukyat, result: event.target.value })}><option>Tidak terlihat</option><option>Terlihat</option></select></div>
            <div className="field rukyat-photo"><label htmlFor="rukyat-photo"><Camera size={15}/>{t('Foto asli (maks. 3 MB)', 'Original photo (max. 3 MB)')}</label><input id="ruyat-photo" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 3 * 1024 * 1024) { tell(t('Foto maksimal 3 MB.', 'Photo must be under 3 MB.')); event.target.value = ''; return; } setRukyat({ ...rukyat, photo: file }); }}/></div>
          </div>}
          {composerError && <p className="community-form-error" role="alert">{composerError}</p>}
          <button type="submit" className="community-submit" disabled={submitting || newPost.trim().length < 3}><Send size={17}/>{submitting ? t('Mengirim…', 'Sending…') : postType === 'ruyat' ? t('Kirim untuk ditinjau', 'Submit for review') : postType === 'tanya' ? t('Kirim pertanyaan', 'Send question') : t('Publikasikan diskusi', 'Publish discussion')}</button>
        </form>
      </section>
    </div>}

    {loadError && <div className="community-load-warning" role="alert"><span>{loadError}</span><button type="button" onClick={() => setReloadKey((value) => value + 1)}>{t('Coba lagi', 'Try again')}</button></div>}

    <section className="community-feed-head"><div><span>{t('LINIMASA', 'TIMELINE')}</span><h2>{tab === 'semua' ? t('Kiriman terbaru', 'Latest posts') : TABS.find((item) => item.id === tab)?.label}</h2></div><small>{filtered.length} {t('kiriman', 'posts')}</small></section>

    {loading ? <div className="community-state"><span className="loading-orbit"/><b>{t('Memuat linimasa…', 'Loading timeline…')}</b></div> : filtered.length === 0 ? <div className="community-state empty"><MessageCircle size={30}/><b>{query ? t('Tidak ada hasil', 'No results') : t('Belum ada kiriman', 'No posts yet')}</b><p>{query ? t('Coba kata kunci atau filter lain.', 'Try another keyword or filter.') : t('Mulai percakapan yang bermanfaat untuk sesama pengamat.', 'Start a useful conversation with fellow observers.')}</p>{!query && <button type="button" className="btn secondary" onClick={() => openComposer()}><Plus size={16}/>{t('Buat kiriman', 'Create post')}</button>}</div> : <div className="community-feed">{filtered.map((post) => <PostCard key={post.id} post={post} onLike={likePost} onOpen={openPost} busy={busyId === post.id}/>)}</div>}

    <button type="button" className={`community-fab ${showComposer ? 'active' : ''}`} onClick={() => showComposer ? setShowComposer(false) : openComposer()} disabled={submitting} aria-label={showComposer ? t('Tutup formulir kiriman', 'Close post form') : t('Buat kiriman baru', 'Create new post')} title={showComposer ? t('Tutup', 'Close') : t('Buat kiriman', 'Create post')}>{showComposer ? <X size={25}/> : <Plus size={27}/>}</button>
  </div>;
}

export default function Komunitas() {
  const { route } = usePFI();
  const match = String(route || '').match(/^komunitas\/([a-zA-Z0-9_-]+)$/);
  return match ? <PostDetail postId={match[1]}/> : <CommunityFeed/>;
}
