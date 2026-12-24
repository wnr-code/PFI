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
import {
  communityCommentCount, communityIdentity, observationTimestamp, toLocalInputValue, zoneForOffset,
} from '../lib/community.js';
import { shareCommunityPost } from '../lib/community-share.js';
import GroupManager from '../components/GroupManager.jsx';
import {
  ArrowLeft, Camera, CheckCircle2, ChevronRight, FileText, Heart, House,
  HelpCircle, MapPin, MessageCircle, Plus, Search, Send, Share2, Telescope, UsersRound, X,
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

function AuthorAvatar({ entity, small = false, decorative = false }) {
  const { t } = usePFI();
  const identity = communityIdentity(entity);
  const [failedUrl, setFailedUrl] = useState('');
  const failed = failedUrl === identity.avatarUrl;

  return <div className={`avatar community-avatar${small ? ' small' : ''}`}>
    {identity.avatarUrl && !failed
      ? <img src={identity.avatarUrl} alt={decorative ? '' : `${identity.name} — ${t('Foto profil', 'Profile photo')}`} aria-hidden={decorative || undefined} referrerPolicy="no-referrer" onError={() => setFailedUrl(identity.avatarUrl)}/>
      : <span aria-hidden="true">{identity.initial}</span>}
  </div>;
}

function AuthorName({ entity, comment = false }) {
  const identity = communityIdentity(entity);
  return <div className={comment ? 'community-comment-identity' : 'community-author-name'}>
    <b>{identity.name}</b>
    {identity.username && <span className="community-username">@{identity.username}</span>}
  </div>;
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

function ObservationDetails({ post, detail = false }) {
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
  const list = <dl className="community-observation">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
  if (detail) return list;
  return <details className="community-observation-disclosure">
    <summary><span>{t('Rincian pengamatan', 'Observation details')}</span><small>{[visibility, post.observedAt ? formatDateTime(post.observedAt, lang) : ''].filter(Boolean).join(' · ')}</small></summary>
    {list}
  </details>;
}

function PostContent({ post, detail = false }) {
  const { t, lang } = usePFI();
  const info = typeInfo(post.type);
  const TypeIcon = info.icon;
  return <>
    <header className="community-post-header">
      <AuthorAvatar entity={post}/>
      <div className="community-author">
        <AuthorName entity={post}/>
        <span className="community-post-meta"><MapPin size={12}/>{post.city || '—'}<i/>{formatDate(post.date, lang)}</span>
      </div>
      <span className="community-kind"><TypeIcon size={13}/>{t(info.label, info.en)}</span>
    </header>
    {post.photo && <img className="community-post-photo" src={post.photo} alt={t('Foto laporan rukyat', 'Observation report photo')} loading={detail ? 'eager' : 'lazy'}/>}
    <div className="community-post-body">
      {post.title && post.title !== post.body && <h3>{post.title}</h3>}
      <p>{post.body}</p>
      <ObservationDetails post={post} detail={detail}/>
      {detail && post.reviewNote && <div className="community-review-note"><b>{t('Catatan peninjau', 'Reviewer note')}</b><p>{post.reviewNote}</p></div>}
    </div>
  </>;
}

export function PostCard({ post, onLike, onComments, onShare, busy }) {
  const { data, t, open } = usePFI();
  const like = () => {
    if (!data.account) { open('auth'); return; }
    onLike(post);
  };
  return <article className={`community-post ${post.type}`}>
    <PostContent post={post}/>
    <div className="community-post-social-stats">
      <span><Heart size={14} fill={post.liked ? 'currentColor' : 'none'}/>{post.likes || 0} {t('suka', 'likes')}</span>
      <button type="button" onClick={() => onComments(post)}><MessageCircle size={14}/>{communityCommentCount(post)} {t('komentar', 'comments')}</button>
    </div>
    <footer className="community-post-footer">
      <div>{post.status === 'verified' ? <span className="post-status verified"><CheckCircle2 size={13}/>{t('Terverifikasi', 'Verified')}</span> : post.type === 'rukyat' && post.status === 'pending' ? <span className="post-status pending">{t('Dalam tinjauan', 'Under review')}</span> : null}</div>
      <div className="community-post-actions">
        <button type="button" className={post.liked ? 'liked' : ''} aria-pressed={Boolean(post.liked)} aria-label={t('Sukai kiriman', 'Like post')} onClick={like} disabled={busy}><Heart size={17} fill={post.liked ? 'currentColor' : 'none'}/><span>{post.likes || 0}</span></button>
        <button type="button" aria-label={t('Buka komentar', 'Open comments')} onClick={() => onComments(post)}><MessageCircle size={17}/><span>{communityCommentCount(post)}</span></button>
        <button type="button" className="community-share-post" aria-label={t('Bagikan postingan', 'Share post')} onClick={() => onShare(post)}><Share2 size={17}/><span>{t('Bagikan', 'Share')}</span></button>
      </div>
    </footer>
  </article>;
}

export function PostDetail({ postId, inSheet = false, onClose, backTo = 'komunitas', backLabel, shareUrl = '' }) {
  const { data, t, lang, tell, update, open } = usePFI();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingAllComments, setLoadingAllComments] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setPost(null); setLoadingAllComments(false);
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
    setPost((current) => ({
      ...current, ...next,
      comments: next.comments === undefined ? current?.comments : next.comments,
    }));
    update((current) => {
      const posts = Array.isArray(current.posts) ? current.posts : [];
      const exists = posts.some((item) => item.id === next.id);
      const merge = (item) => ({
        ...item, ...next,
        comments: next.comments === undefined ? item.comments : next.comments,
      });
      return { posts: exists ? posts.map((item) => item.id === next.id ? merge(item) : item) : [next, ...posts] };
    });
  };

  const share = async () => {
    if (!post) return;
    const result = await shareCommunityPost(post, globalThis.location, shareUrl ? { url: shareUrl } : {});
    if (result.status === 'copied') tell(t('Tautan postingan disalin.', 'Post link copied.'));
    else if (result.status === 'manual') tell(`${t('Salin tautan ini:', 'Copy this link:')} ${result.url}`);
  };

  const loadAllComments = async () => {
    if (!post || loadingAllComments) return;
    setLoadingAllComments(true);
    try {
      applyPost(await api(`/api/posts/${encodeURIComponent(post.id)}?comments=all`));
    } catch (e) { tell(e.message || t('Komentar tambahan gagal dimuat.', 'Additional comments could not be loaded.')); }
    finally { setLoadingAllComments(false); }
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

  const closeDetail = () => { if (inSheet && onClose) onClose(); else go(backTo); };

  return <div className={`page-wrap community-page community-social-page post-detail-page page-enter${inSheet ? ' post-detail-sheet-content' : ''}`}>
    {!inSheet && <button type="button" className="community-back" onClick={closeDetail}><ArrowLeft size={18}/>{backLabel || t('Kembali ke Komunitas', 'Back to Community')}</button>}
    {loading ? <div className="community-state"><span className="loading-orbit"/><b>{t('Memuat kiriman…', 'Loading post…')}</b></div> : error ? <div className="community-state empty" role="alert"><MessageCircle size={30}/><b>{t('Kiriman tidak ditemukan', 'Post not found')}</b><p>{error}</p><button className="btn secondary" onClick={closeDetail}>{inSheet ? t('Tutup', 'Close') : t('Kembali ke linimasa', 'Back to timeline')}</button></div> : post && <>
      <article className={`community-post community-post-detail ${post.type}`}><PostContent post={post} detail/></article>
      <section className="community-detail-actions" aria-label={t('Interaksi kiriman', 'Post interactions')}>
        <button type="button" className={post.liked ? 'liked' : ''} aria-pressed={Boolean(post.liked)} onClick={like} disabled={busy}><Heart size={19} fill={post.liked ? 'currentColor' : 'none'}/>{post.likes || 0} {t('suka', 'likes')}</button>
        <span><MessageCircle size={19}/>{communityCommentCount(post)} {t('komentar', 'comments')}</span>
        <button type="button" className="community-share-post" aria-label={t('Bagikan postingan', 'Share post')} onClick={share}><Share2 size={18}/>{t('Bagikan', 'Share')}</button>
        {post.status === 'verified' && <span className="post-status verified"><CheckCircle2 size={14}/>{t('Terverifikasi', 'Verified')}</span>}
      </section>
      <section className="community-comments" aria-label={inSheet ? t('Komentar', 'Comments') : undefined} aria-labelledby={inSheet ? undefined : 'community-comments-title'}>
        {!inSheet && <header><div><span>{t('PERCAKAPAN', 'CONVERSATION')}</span><h2 id="community-comments-title">{t('Komentar', 'Comments')}</h2></div><MessageCircle size={21}/></header>}
        <div className="community-comment-list">
          {post.comments?.length ? post.comments.map((item) => <article key={item.id}><AuthorAvatar entity={item} small/><div><AuthorName entity={item} comment/><small>{formatDateTime(item.date, lang)}</small><p>{item.text}</p></div></article>) : Array.isArray(post.comments) ? <p className="community-comments-empty">{t('Belum ada komentar. Mulai percakapan yang bermanfaat.', 'No comments yet. Start a useful conversation.')}</p> : <p className="community-comments-empty">{t('Komentar perlu dimuat saat online.', 'Comments need to be loaded while online.')}</p>}
        </div>
        {communityCommentCount(post) > (post.comments?.length || 0) && <button type="button" className="btn secondary community-load-comments" onClick={loadAllComments} disabled={loadingAllComments}>{loadingAllComments ? t('Memuat komentar…', 'Loading comments…') : t('Muat semua komentar', 'Load all comments')}</button>}
        {data.account && <form className="community-comment-form" onSubmit={submitComment}>
          <label htmlFor="new-comment">{t('Tulis komentar', 'Write a comment')}</label>
          <textarea id="new-comment" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={1400} rows={3} placeholder={t('Bagikan tanggapan atau pertanyaan…', 'Share a response or question…')}/>
          <div><small>{comment.length}/1400</small><button type="submit" className="btn primary" disabled={busy || !comment.trim()}><Send size={16}/>{busy ? t('Mengirim…', 'Sending…') : t('Kirim komentar', 'Send comment')}</button></div>
        </form>}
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

function scrollToCommunitySection(id) {
  const element = globalThis.document?.getElementById(id);
  if (element?.tagName === 'DETAILS') element.open = true;
  element?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

function CommunityTopNav({ tab, onTab }) {
  const { t } = usePFI();
  return <nav className="community-social-nav" aria-label={t('Navigasi Komunitas', 'Community navigation')}>
    <a className="community-social-brand" href="/komunitas" onClick={(event) => { event.preventDefault(); onTab('semua'); }}><UsersRound size={20}/><span>{t('Komunitas', 'Community')}</span></a>
    <div className="community-social-nav-links">
      <button type="button" className={tab === 'semua' ? 'active' : ''} aria-pressed={tab === 'semua'} onClick={() => onTab('semua')}><House size={17}/><span>{t('Linimasa', 'Feed')}</span></button>
      <button type="button" onClick={() => scrollToCommunitySection('community-groups')}><UsersRound size={17}/><span>{t('Grup', 'Groups')}</span></button>
      <button type="button" onClick={() => scrollToCommunitySection('community-about')}><FileText size={17}/><span>{t('Tentang', 'About')}</span></button>
    </div>
    <span className="community-social-nav-note"><CheckCircle2 size={15}/>{t('Ruang pengamat', 'Observer space')}</span>
  </nav>;
}

function CommunityLeftRail({ tab, onTab }) {
  const { data, t } = usePFI();
  const identity = communityIdentity(data.account || { name: t('Tamu', 'Guest') });
  return <aside className="community-left-rail" aria-label={t('Jelajahi Komunitas', 'Explore Community')}>
    <section className="community-rail-card community-rail-profile">
      <AuthorAvatar entity={data.account || { name: identity.name }} decorative/>
      <div><b>{data.account ? identity.name : t('Masuk ke Komunitas', 'Join the Community')}</b><small>{data.account ? (identity.username ? `@${identity.username}` : t('Pengamat PFI', 'PFI observer')) : t('Lihat feed dan ikuti diskusi pengamat', 'View the feed and follow observer discussions')}</small></div>
    </section>
    <nav className="community-rail-card community-rail-nav" aria-label={t('Pintasan Komunitas', 'Community shortcuts')}>
      <button type="button" className={tab === 'semua' ? 'active' : ''} onClick={() => onTab('semua')}><House size={18}/><span>{t('Linimasa', 'Feed')}</span></button>
      <button type="button" onClick={() => scrollToCommunitySection('community-controls')}><Search size={18}/><span>{t('Cari kiriman', 'Search posts')}</span></button>
      <button type="button" onClick={() => scrollToCommunitySection('community-groups')}><UsersRound size={18}/><span>{t('Kelompok', 'Groups')}</span></button>
      <button type="button" onClick={() => scrollToCommunitySection('community-about')}><FileText size={18}/><span>{t('Tentang', 'About')}</span></button>
    </nav>
    <section className="community-rail-card community-rail-note"><CheckCircle2 size={19}/><p>{t('Bagikan catatan lapangan yang jelas, hormati sesama pengamat, dan verifikasi laporan sebelum dipercaya.', 'Share clear field notes, respect fellow observers, and verify reports before trusting them.')}</p></section>
  </aside>;
}

function CommunityStories({ posts, onOpen }) {
  const { t } = usePFI();
  const stories = posts.slice(0, 5);
  return <section className="community-stories" aria-label={t('Sorotan komunitas', 'Community stories')}>
    <header><div><span>{t('SOROTAN', 'STORIES')}</span><h2>{t('Cerita pengamat', 'Observer stories')}</h2></div><small>{stories.length} {t('sorotan', 'stories')}</small></header>
    {stories.length ? <div className="community-story-list">{stories.map((post, index) => {
      const Icon = typeInfo(post.type).icon;
      return <button type="button" className="community-story" key={post.id} aria-label={`${t('Buka sorotan', 'Open story')} ${index + 1}`} onClick={() => onOpen(post)}>
        <span className="community-story-visual">{post.photo ? <img src={post.photo} alt="" aria-hidden="true" loading="lazy"/> : <Icon size={30}/>}<span className="community-story-shade"/></span>
        <span className="community-story-copy"><b>{t('Sorotan', 'Story')} {index + 1}</b><small>{t('Dari linimasa', 'From the feed')}</small></span>
      </button>;
    })}</div> : <p className="community-story-empty">{t('Sorotan akan muncul saat ada kiriman dari pengamat.', 'Stories will appear when observers share posts.')}</p>}
  </section>;
}

function CommunityQuickComposer({ onOpen }) {
  const { data, t } = usePFI();
  return <section className="community-quick-composer" aria-label={t('Buat kiriman', 'Create post')}>
    <div className="community-quick-composer-top">
      <AuthorAvatar entity={data.account || { name: t('Tamu', 'Guest') }} decorative/>
      <button type="button" className="community-quick-composer-input" onClick={() => onOpen()}>{data.account ? t('Bagikan sesuatu dengan pengamat lain…', 'Share something with other observers…') : t('Masuk untuk mulai berdiskusi…', 'Sign in to start a discussion…')}</button>
    </div>
    <div className="community-quick-composer-actions">
      <button type="button" onClick={() => onOpen('diskusi')}><MessageCircle size={18}/><span>{t('Diskusi', 'Discussion')}</span></button>
      <button type="button" onClick={() => onOpen('rukyat')}><Camera size={18}/><span>{t('Foto & rukyat', 'Photo & report')}</span></button>
      <button type="button" onClick={() => onOpen('tanya')}><HelpCircle size={18}/><span>{t('Tanya', 'Question')}</span></button>
    </div>
  </section>;
}

function CommunityRightRail({ posts, groups }) {
  const { t } = usePFI();
  const reports = posts.filter((post) => post.type === 'rukyat').length;
  return <aside className="community-right-rail" aria-label={t('Informasi Komunitas', 'Community information')}>
    <section className="community-rail-card community-about-card" id="community-about">
      <div className="community-rail-card-title"><FileText size={18}/><h2>{t('Tentang Komunitas', 'About Community')}</h2></div>
      <p>{t('Ruang diskusi dan laporan lapangan untuk pengamat falaq di Indonesia.', 'A discussion and field-report space for falaq observers in Indonesia.')}</p>
      <dl className="community-about-stats"><div><dt>{t('Kiriman', 'Posts')}</dt><dd>{posts.length}</dd></div><div><dt>{t('Laporan', 'Reports')}</dt><dd>{reports}</dd></div><div><dt>{t('Grup', 'Groups')}</dt><dd>{groups.length}</dd></div></dl>
    </section>
    <details className="community-rail-card community-groups-disclosure" id="community-groups" open>
      <summary><UsersRound size={18}/><span>{t('Kelompok pengamat', 'Observer groups')}</span><ChevronRight size={16}/></summary>
      <GroupManager/>
    </details>
  </aside>;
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
  const [commentPostId, setCommentPostId] = useState(null);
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
  }, [data.account?.id, (data.groups || []).join(','), reloadKey]);

  useEffect(() => {
    if (!showComposer) return undefined;
    const escape = (event) => { if (event.key === 'Escape' && !submitting) setShowComposer(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [showComposer, submitting]);

  useEffect(() => {
    if (!commentPostId) return undefined;
    const escape = (event) => { if (event.key === 'Escape') setCommentPostId(null); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [commentPostId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return posts.filter((post) => {
      if (tab !== 'semua' && post.type !== tab) return false;
      if (!needle) return true;
      return [post.title, post.body, post.author, post.authorUsername, post.city].some((value) => String(value || '').toLocaleLowerCase().includes(needle));
    });
  }, [posts, tab, query]);

  const openComposer = (type = 'diskusi') => {
    if (!data.account) { open('auth'); return; }
    setPostType(type); setComposerError('');
    if (type === 'rukyat') setRukyat(blankRukyat(loc));
    setShowComposer(true);
  };

  const createPost = async (event) => {
    event.preventDefault();
    if (!data.account) { open('auth'); return; }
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
      if (postType === 'rukyat') {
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
      if (postType === 'rukyat' && rukyat.photo && !created.photo) {
        const upload = new FormData(); upload.append('photo', rukyat.photo);
        try { await api(`/api/posts/${created.id}/photo`, 'POST', upload); }
        catch (photoError) { photoWarning = `${t('Laporan tersimpan, tetapi foto gagal diunggah: ', 'Report saved, but photo upload failed: ')}${photoError.message}`; }
      }
      setNewPost(''); setNewPostTitle(''); setSelectedGroup(''); setRukyat(blankRukyat(loc));
      setTab(postType === 'rukyat' ? 'rukyat' : postType === 'tanya' ? 'tanya' : 'diskusi');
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

  const sharePost = async (post) => {
    const result = await shareCommunityPost(post);
    if (result.status === 'copied') tell(t('Tautan postingan disalin.', 'Post link copied.'));
    else if (result.status === 'manual') tell(`${t('Salin tautan ini:', 'Copy this link:')} ${result.url}`);
  };

  const likePost = async (post) => {
    if (busyId) return;
    setBusyId(post.id);
    try {
      const updated = await api(`/api/posts/${encodeURIComponent(post.id)}/like`, 'POST', { liked: !post.liked });
      const next = posts.map((item) => item.id === updated.id ? {
        ...item, ...updated,
        comments: updated.comments === undefined ? item.comments : updated.comments,
      } : item);
      setPosts(next); update({ posts: next }); await offlineStore('posts', next);
    } catch (e) { tell(e.message || t('Like gagal disimpan.', 'Could not save the like.')); }
    finally { setBusyId(''); }
  };

  const openPost = (post) => go(`komunitas/${post.id}`);
  const openComments = (post) => setCommentPostId(post.id);
  const canChooseGroup = groups.filter((group) => ['admin', 'owner'].includes(data.account?.role) || data.groups?.includes(group.id));

  return <div className="page-wrap community-page community-social-page page-enter">
    <section className="community-hero">
      <div><div className="eyebrow"><i /> {t('RUANG PENGAMAT', 'OBSERVER SPACE')}</div><h1>{t('Komunitas Falaq', 'Falaq Community')}</h1><p>{t('Diskusi, pertanyaan, catatan lapangan, dan laporan rukyat dari pengamat di seluruh Indonesia.', 'Discussions, questions, field notes, and crescent reports from observers across Indonesia.')}</p></div>
      <div className="community-summary" aria-label={t('Ringkasan komunitas', 'Community summary')}><span><b>{posts.length}</b>{t('kiriman', 'posts')}</span><span><b>{posts.filter((post) => post.type === 'rukyat').length}</b>{t('laporan rukyat', 'reports')}</span></div>
    </section>

    <CommunityTopNav tab={tab} onTab={setTab}/>
    <div className="community-social-layout">
      <CommunityLeftRail tab={tab} onTab={setTab}/>
      <div className="community-center-column">
        <CommunityStories posts={posts} onOpen={openPost}/>
        {data.account && <CommunityQuickComposer onOpen={openComposer}/>}

    <section className="community-controls" id="community-controls" aria-label={t('Pencarian dan filter kiriman', 'Post search and filters')}>
      <label className="community-search"><Search size={18}/><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Cari kiriman, pengamat, atau lokasi…', 'Search posts, observers, or locations…')} aria-label={t('Cari kiriman', 'Search posts')}/>{query && <button type="button" onClick={() => setQuery('')} aria-label={t('Hapus pencarian', 'Clear search')}><X size={16}/></button>}</label>
      <div className="community-tabs" role="tablist" aria-label={t('Filter kiriman', 'Post filters')}>{TABS.map((item) => <button key={item.id} role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}><item.icon size={16}/>{t(item.label, item.en)}<small>{item.id === 'semua' ? posts.length : posts.filter((post) => post.type === item.id).length}</small></button>)}</div>
    </section>

    {data.account && showComposer && <div className="community-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setShowComposer(false); }}>
      <section className="community-compose-card" role="dialog" aria-modal="true" aria-labelledby="community-composer-title">
        <header><div><span>{t('KIRIMAN BARU', 'NEW POST')}</span><h2 id="community-composer-title">{postType === 'rukyat' ? t('Laporan pengamatan', 'Observation report') : postType === 'tanya' ? t('Ajukan pertanyaan', 'Ask a question') : t('Mulai diskusi', 'Start a discussion')}</h2></div><button type="button" onClick={() => setShowComposer(false)} disabled={submitting} aria-label={t('Tutup composer', 'Close composer')}><X size={21}/></button></header>
        <form onSubmit={createPost} className="community-composer">
          <div className="community-type-picker">{[
            ['diskusi', 'Diskusi', 'Discussion', MessageCircle], ['tanya', 'Tanya', 'Question', HelpCircle], ['rukyat', 'Laporan Rukyat', 'Crescent report', Telescope],
          ].map(([id, label, en, Icon]) => <button key={id} type="button" className={postType === id ? 'active' : ''} aria-pressed={postType === id} onClick={() => { setPostType(id); setComposerError(''); }}><Icon size={17}/>{t(label, en)}</button>)}</div>
          <div className="field community-title"><label htmlFor="post-title">{t('Judul (opsional)', 'Title (optional)')}</label><input id="post-title" value={newPostTitle} onChange={(event) => setNewPostTitle(event.target.value)} maxLength={120} placeholder={t('Ringkas topik kiriman', 'Summarize the topic')}/></div>
          <div className="field community-notes"><label htmlFor="post-body">{t('Apa yang ingin Anda bagikan?', 'What would you like to share?')}</label><textarea id="post-body" autoFocus value={newPost} onChange={(event) => setNewPost(event.target.value)} placeholder={t('Tuliskan catatan secara jelas dan bermanfaat…', 'Write a clear and useful note…')} minLength={3} maxLength={4000} required rows={4}/><small className="field-hint">{newPost.length}/4000</small></div>
          {canChooseGroup.length > 0 && <div className="field"><label htmlFor="post-group">{t('Kelompok (opsional)', 'Group (optional)')}</label><select id="post-group" value={selectedGroup} onChange={(event) => setSelectedGroup(event.target.value)}><option value="">{t('Tanpa kelompok', 'No group')}</option>{canChooseGroup.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></div>}
          {postType === 'rukyat' && <div className="rukyat-form-grid">
            <div className="field"><label htmlFor="rukyat-lat">Latitude</label><input id="rukyat-lat" type="number" step="any" min="-90" max="90" value={rukyat.lat} onChange={(event) => setRukyat({ ...rukyat, lat: event.target.value })} required/></div>
            <div className="field"><label htmlFor="rukyat-lon">Longitude</label><input id="rukyat-lon" type="number" step="any" min="-180" max="180" value={rukyat.lon} onChange={(event) => setRukyat({ ...rukyat, lon: event.target.value })} required/></div>
            <div className="field"><label htmlFor="rukyat-time">{t('Waktu pengamatan', 'Observation time')}</label><input id="rukyat-time" type="datetime-local" value={rukyat.observedAt} onChange={(event) => setRukyat({ ...rukyat, observedAt: event.target.value })} required/></div>
            <div className="field"><label htmlFor="rukyat-tool">{t('Instrumen', 'Instrument')}</label><input id="rukyat-tool" value={rukyat.instrument} onChange={(event) => setRukyat({ ...rukyat, instrument: event.target.value })} minLength={2} maxLength={180} required placeholder={t('Teleskop/binokular', 'Telescope/binoculars')}/></div>
            <div className="field"><label htmlFor="rukyat-weather">{t('Cuaca', 'Weather')}</label><input id="rukyat-weather" value={rukyat.weather} onChange={(event) => setRukyat({ ...rukyat, weather: event.target.value })} minLength={2} maxLength={100} required placeholder={t('Cerah, berawan…', 'Clear, cloudy…')}/></div>
            <div className="field"><label htmlFor="rukyat-result">{t('Hasil', 'Result')}</label><select id="rukyat-result" value={rukyat.result} onChange={(event) => setRukyat({ ...rukyat, result: event.target.value })}><option>Tidak terlihat</option><option>Terlihat</option></select></div>
            <div className="field rukyat-photo"><label htmlFor="rukyat-photo"><Camera size={15}/>{t('Foto asli (maks. 3 MB)', 'Original photo (max. 3 MB)')}</label><input id="rukyat-photo" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 3 * 1024 * 1024) { tell(t('Foto maksimal 3 MB.', 'Photo must be under 3 MB.')); event.target.value = ''; return; } setRukyat({ ...rukyat, photo: file }); }}/></div>
          </div>}
          {composerError && <p className="community-form-error" role="alert">{composerError}</p>}
          <button type="submit" className="community-submit" disabled={submitting || newPost.trim().length < 3}><Send size={17}/>{submitting ? t('Mengirim…', 'Sending…') : postType === 'rukyat' ? t('Kirim untuk ditinjau', 'Submit for review') : postType === 'tanya' ? t('Kirim pertanyaan', 'Send question') : t('Publikasikan diskusi', 'Publish discussion')}</button>
        </form>
      </section>
    </div>}

    {loadError && <div className="community-load-warning" role="alert"><span>{loadError}</span><button type="button" onClick={() => setReloadKey((value) => value + 1)}>{t('Coba lagi', 'Try again')}</button></div>}

    <section className="community-feed-head"><div><span>{t('LINIMASA', 'TIMELINE')}</span><h2>{tab === 'semua' ? t('Kiriman terbaru', 'Latest posts') : TABS.find((item) => item.id === tab)?.label}</h2></div><small>{filtered.length} {t('kiriman', 'posts')}</small></section>

    {loading ? <div className="community-state"><span className="loading-orbit"/><b>{t('Memuat linimasa…', 'Loading timeline…')}</b></div> : filtered.length === 0 ? <div className="community-state empty"><MessageCircle size={30}/><b>{query ? t('Tidak ada hasil', 'No results') : t('Belum ada kiriman', 'No posts yet')}</b><p>{query ? t('Coba kata kunci atau filter lain.', 'Try another keyword or filter.') : t('Mulai percakapan yang bermanfaat untuk sesama pengamat.', 'Start a useful conversation with fellow observers.')}</p>{data.account && !query && <button type="button" className="btn secondary" onClick={() => openComposer()}><Plus size={16}/>{t('Buat kiriman', 'Create post')}</button>}</div> : <div className="community-feed">{filtered.map((post) => <PostCard key={post.id} post={post} onLike={likePost} onComments={openComments} onShare={sharePost} busy={busyId === post.id}/>)}</div>}

      </div>
      <CommunityRightRail posts={posts} groups={groups}/>
    </div>

    {commentPostId && <div className="community-comment-sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setCommentPostId(null); }}>
      <section className="community-comment-sheet" role="dialog" aria-modal="true" aria-labelledby="community-comment-sheet-title">
        <header className="community-comment-sheet-header">
          <div><span>{t('PERCAKAPAN', 'CONVERSATION')}</span><h2 id="community-comment-sheet-title">{t('Komentar', 'Comments')}</h2></div>
          <button type="button" onClick={() => setCommentPostId(null)} aria-label={t('Tutup komentar', 'Close comments')}><X size={21}/></button>
        </header>
        <PostDetail postId={commentPostId} inSheet onClose={() => setCommentPostId(null)}/>
      </section>
    </div>}

    {data.account && <button type="button" className={`community-fab ${showComposer ? 'active' : ''}`} onClick={() => showComposer ? setShowComposer(false) : openComposer()} disabled={submitting} aria-label={showComposer ? t('Tutup formulir kiriman', 'Close post form') : t('Buat kiriman baru', 'Create new post')} title={showComposer ? t('Tutup', 'Close') : t('Buat kiriman', 'Create post')}>{showComposer ? <X size={25}/> : <Plus size={27}/>}</button>}
  </div>;
}

export default function Komunitas() {
  const { route } = usePFI();
  const match = String(route || '').match(/^komunitas\/([a-zA-Z0-9_-]+)$/);
  return match ? <PostDetail postId={match[1]}/> : <CommunityFeed/>;
}
