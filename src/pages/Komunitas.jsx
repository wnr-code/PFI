/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePFI, go } from '../state.jsx';
import { api, offlineStore, offlineGet } from '../lib/api.js';
import {
  communityCommentCount, communityIdentity, observationTimestamp, toLocalInputValue, zoneForOffset,
} from '../lib/community.js';
import { shareCommunityPost } from '../lib/community-share.js';
import { takeCalculationDraft } from '../lib/calculation-share.js';
import CalculationPostBody, { parseCalculationBody } from '../components/CalculationPostBody.jsx';
import { deviceLocation } from '../lib/device-location.js';
import { onGrantedLocation } from '../lib/auto-location.js';
import { COMMUNITY_CATEGORY_INTENT, consumeCommunityCategory, openCommunityCategory } from '../lib/community-navigation.js';
import GroupManager from '../components/GroupManager.jsx';
import { COMMUNITY_CATEGORIES, validCommunityCategory } from '../lib/community-categories.js';
import {
  ArrowLeft, Building2, Camera, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, FileText, Heart, House,
  HelpCircle, MapPin, MessageCircle, Plus, Search, Send, Share2, ShieldCheck, Telescope, Trash2, Pencil, UsersRound, X,
} from 'lucide-react';

const TABS = [
  { id: 'semua', label: 'Semua', en: 'All', icon: UsersRound },
  { id: 'diskusi', label: 'Diskusi', en: 'Discussions', icon: MessageCircle },
  { id: 'tanya', label: 'Tanya', en: 'Questions', icon: HelpCircle },
  { id: 'rukyat', label: 'Rukyat', en: 'Rukyat', icon: Telescope },
];

const TYPE_INFO = {
  diskusi: { label: 'Diskusi', en: 'Discussion', icon: MessageCircle },
  observasi: { label: 'Observasi', en: 'Observation', icon: Telescope },
  penelitian: { label: 'Penelitian', en: 'Research', icon: FileText },
  pengumuman: { label: 'Pengumuman resmi', en: 'Official announcement', icon: FileText },
  agenda: { label: 'Kegiatan', en: 'Event', icon: CalendarDays },
  artikel: { label: 'Artikel', en: 'Article', icon: FileText },
  tanya: { label: 'Tanya', en: 'Question', icon: HelpCircle },
  rukyat: { label: 'Rukyat', en: 'Rukyat', icon: Telescope },
  panduan: { label: 'Panduan', en: 'Guide', icon: FileText },
  redaksi: { label: 'Redaksi PFI', en: 'PFI Editorial', icon: FileText },
};

function typeInfo(type) {
  return TYPE_INFO[type] || TYPE_INFO.diskusi;
}

function AuthorAvatar({ entity, small = false, decorative = false }) {
  const { t } = usePFI();
  const identity = communityIdentity(entity);
  if (entity.publicationKind === 'redaksi' || (entity.type === 'panduan' && !entity.authorId && entity.author === 'Redaksi PFI')) { identity.name = 'Redaksi PFI'; identity.avatarUrl = '/images/pfi-brand.png'; }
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
  const editorial = entity.publicationKind === 'redaksi' || (entity.type === 'panduan' && !entity.authorId && entity.author === 'Redaksi PFI');
  if (editorial) identity.name = 'Redaksi PFI';
  const username = editorial ? '' : entity.authorUsername || entity.username;
  return <div className={comment ? 'community-comment-identity' : 'community-author-name'}>
    {username ? <a className="community-author-link" href={`/u/${encodeURIComponent(username)}`} onClick={event => { event.preventDefault(); go(`u/${username}`); }} aria-label={`Profil ${identity.name}`}><b>{identity.name}</b><span className="community-username">@{username}</span></a> : <b>{identity.name}</b>}
    {entity.authorRole === 'owner' && !editorial && <span className="community-developer-mark" title={usePFI().t('Developers PFI terverifikasi','Verified PFI Developers')} aria-label={usePFI().t('Developers PFI terverifikasi','Verified PFI Developers')}><ShieldCheck size={14}/>{usePFI().t('Developers PFI','PFI Developers')}</span>}
    {editorial && <span className="editorial-identity">{usePFI().t('Publikasi resmi PFI','Official PFI publication')}</span>}
  </div>;
}

function EditorialRail({ posts, t }) {
  const viewport = useRef(null);
  const paused = useRef(false);
  const [active, setActive] = useState(0);
  const move = (offset) => {
    const target = viewport.current;
    if (!target || posts.length < 2) return;
    const next = (active + offset + posts.length) % posts.length;
    target.scrollTo?.({ left:target.children[next].offsetLeft-target.children[0].offsetLeft, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    setActive(next);
  };
  useEffect(() => {
    if (posts.length < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => { if (!paused.current && !document.hidden) setActive(current => {
      const next = (current + 1) % posts.length;
      const track = viewport.current;
      if (track) track.scrollTo?.({left:track.children[next].offsetLeft-track.children[0].offsetLeft,behavior:'smooth'});
      return next;
    }); }, 6500);
    return () => window.clearInterval(timer);
  }, [posts.length]);
  if (!posts.length) return null;
  return <section className="editorial-rail" aria-label={t('Redaksi PFI','PFI Editorial')} onPointerEnter={()=>{paused.current=true}} onPointerLeave={()=>{paused.current=false}} onFocusCapture={()=>{paused.current=true}} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))paused.current=false}}>
    <header><div><span>{t('PILIHAN REDAKSI','EDITORIAL PICKS')}</span><h2><img src="/images/pfi-brand.png" alt=""/>{t('Redaksi PFI','PFI Editorial')}</h2></div>{posts.length>1&&<div className="editorial-rail-controls"><button type="button" onClick={()=>move(-1)} aria-label={t('Redaksi sebelumnya','Previous editorial')}><ChevronLeft size={18}/></button><span>{active+1}/{posts.length}</span><button type="button" onClick={()=>move(1)} aria-label={t('Redaksi berikutnya','Next editorial')}><ChevronRight size={18}/></button></div>}</header>
    <div className="editorial-rail-track" ref={viewport} onScroll={event=>{const target=event.currentTarget;const cards=[...target.children];const index=cards.reduce((best,card,i)=>Math.abs(card.offsetLeft-cards[0].offsetLeft-target.scrollLeft)<Math.abs(cards[best].offsetLeft-cards[0].offsetLeft-target.scrollLeft)?i:best,0);setActive(index)}}>
      {posts.map(post=><button type="button" className="editorial-rail-card" key={post.id} onClick={()=>go(`komunitas/${post.id}`)}><span>{t('PUBLIKASI RESMI','OFFICIAL PUBLICATION')} · {post.category ? COMMUNITY_CATEGORIES.find(([id])=>id===post.category)?.[1] || t('Ilmu Falak','Falaq') : t('Ilmu Falak','Falaq')}</span><b>{post.title}</b><small>{post.body}</small><em>{t('Baca kiriman','Read post')} <ChevronRight size={15}/></em></button>)}
    </div>
  </section>;
}

function PostLabelSheet({ post, source, onClose }) {
  const { t } = usePFI();
  const info = typeInfo(post.publicationKind || post.type);
  const category = COMMUNITY_CATEGORIES.find(([id]) => id === post.category);
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);
  return createPortal(<div className="community-page community-social-page community-label-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="community-label-sheet" role="dialog" aria-modal="true" aria-label={t('Rincian publikasi','Publication details')}>
      <header><div><small>{t('RINCIAN PUBLIKASI','PUBLICATION DETAILS')}</small><h2>{t(info.label,info.en)}</h2></div><button type="button" onClick={onClose} aria-label={t('Tutup rincian','Close details')}><X size={20}/></button></header>
      <dl><div><dt>{t('Kategori','Category')}</dt><dd>{category ? t(category[1],category[2]) : t('Belum dikategorikan','Uncategorized')}</dd></div><div><dt>{t('Jenis','Type')}</dt><dd>{t(info.label,info.en)}</dd></div>{source && <div><dt>{t('Lembaga','Institution')}</dt><dd>{source.name}</dd></div>}</dl>
      {category && <button type="button" className="btn primary" onClick={() => { onClose(); openCommunityCategory(category[0],go); }}>{t('Lihat publikasi kategori ini','Explore this category')}<ChevronRight size={16}/></button>}
      {source && <button type="button" className="btn secondary" onClick={() => { onClose(); go(`lembaga/${source.slug}`); }}>{t('Buka halaman lembaga','Open institution page')}<ChevronRight size={16}/></button>}
    </section>
  </div>, document.body);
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
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const escape = event => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open]);
  const latitude = post.latitude ?? post.lat;
  const longitude = post.longitude ?? post.lon;
  const visibility = post.visibility ?? post.result;
  const rows = [
    [t('Waktu pengamatan', 'Observation time'), post.observedAt ? formatDateTime(post.observedAt, lang) : ''],
    [t('Zona waktu', 'Time zone'), post.timeZone ? `${post.timeZone}${post.utcOffsetMinutes !== undefined ? ` (UTC${post.utcOffsetMinutes >= 0 ? '+' : ''}${post.utcOffsetMinutes / 60})` : ''}` : post.offset !== undefined ? `UTC${post.offset >= 0 ? '+' : ''}${post.offset}` : ''],
    [t('Koordinat', 'Coordinates'), latitude !== undefined && longitude !== undefined ? `${latitude}°, ${longitude}°` : ''],
    [t('Akurasi koordinat', 'Coordinate accuracy'), post.accuracyMeters !== null && post.accuracyMeters !== undefined && post.accuracyMeters !== '' ? `${post.accuracyMeters} m` : ''],
    [t('Objek langit', 'Celestial object'), post.object || ''],
    [t('Instrumen', 'Instrument'), post.instrument || ''],
    [t('Cuaca', 'Weather'), post.weather || ''],
    [t('Hasil', 'Result'), visibility || ''],
    [t('Elevasi', 'Elevation'), post.elevation !== null && post.elevation !== undefined && post.elevation !== '' ? `${post.elevation} m` : ''],
  ].filter(([, value]) => value !== '' && value !== null && value !== undefined);
  if (!rows.length) return null;
  return <>
    <button type="button" className="community-observation-trigger" onClick={() => setOpen(true)} aria-haspopup="dialog">
      <span>{t('Rincian pengamatan', 'Observation details')}</span><small>{[visibility, post.observedAt ? formatDateTime(post.observedAt, lang) : ''].filter(Boolean).join(' · ')}</small><ChevronRight size={18}/>
    </button>
    {open && createPortal(<div className="community-page community-social-page community-label-backdrop community-observation-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="community-label-sheet community-observation-sheet" role="dialog" aria-modal="true" aria-labelledby="community-observation-title">
        <header><div><small>{t('DATA LAPANGAN', 'FIELD DATA')}</small><h2 id="community-observation-title">{t('Rincian pengamatan', 'Observation details')}</h2></div><button type="button" onClick={() => setOpen(false)} aria-label={t('Tutup rincian pengamatan', 'Close observation details')}><X size={20}/></button></header>
        <dl className="community-observation">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </section>
    </div>, document.body)}
  </>;
}

function PostContent({ post, detail = false, source = null }) {
  const { t, lang } = usePFI();
  source = source || post.institution || null;
  const info = typeInfo(post.publicationKind || post.type);
  const TypeIcon = info.icon;
  const [labelOpen, setLabelOpen] = useState(false);
  const category = COMMUNITY_CATEGORIES.find(([id]) => id === post.category);
  return <>
    <header className="community-post-header">
      <AuthorAvatar entity={source ? {author:source.name,authorAvatarUrl:source.avatarUrl || '',initial:source.name?.slice(0,2)} : post}/>
      <div className="community-author">
        {source ? <a className="community-author-link" href={`/lembaga/${encodeURIComponent(source.slug)}`} onClick={event => { event.preventDefault(); go(`lembaga/${source.slug}`); }}><b>{source.name}</b></a> : <AuthorName entity={post}/>}
        <span className="community-post-meta"><MapPin size={12}/>{post.city || '—'}<i/>{formatDate(post.date, lang)}</span>
      </div>
      <button type="button" className="community-kind community-label-trigger" onClick={()=>setLabelOpen(true)} aria-label={`${t('Rincian publikasi','Publication details')}: ${t(info.label,info.en)}`}><TypeIcon size={13}/>{t(info.label, info.en)}</button>
    </header>
    {post.photo && <img className="community-post-photo" src={post.photo} alt={t('Foto laporan rukyat', 'Observation report photo')} loading={detail ? 'eager' : 'lazy'}/>}
    <div className="community-post-body">
      {post.title && post.title !== post.body && <h3>{post.title}</h3>}
      <CalculationPostBody body={post.body} title={post.title} t={t}/>
      <button type="button" className="knowledge-category community-label-trigger" onClick={()=>setLabelOpen(true)} aria-label={`${t('Rincian kategori','Category details')}: ${category ? t(category[1],category[2]) : t('Belum dikategorikan','Uncategorized')}`}>{category ? t(category[1],category[2]) : t('Belum dikategorikan','Uncategorized')}</button>
      <ObservationDetails post={post}/>
      {detail && post.reviewNote && <div className="community-review-note"><b>{t('Catatan peninjau', 'Reviewer note')}</b><p>{post.reviewNote}</p></div>}
    </div>
    {labelOpen && <PostLabelSheet post={post} source={source} onClose={()=>setLabelOpen(false)}/>}
  </>;
}

export function PostCard({ post, onLike, onComments, onShare, busy, source }) {
  const { data, t, open } = usePFI();
  const like = () => {
    if (!data.account) { open('auth'); return; }
    onLike(post);
  };
  return <article className={`community-post ${post.type} ${parseCalculationBody(post.body, post.title) ? 'community-calculation-post' : ''}`}>
    <PostContent post={post} source={source}/>
    <div className="community-post-social-stats">
      <span><Heart size={14} fill={post.liked ? 'currentColor' : 'none'}/>{post.likes || 0} {t('suka', 'likes')}</span>
      <button type="button" onClick={() => onComments(post)}><MessageCircle size={14}/>{communityCommentCount(post)} {t('komentar', 'comments')}</button>
    </div>
    <footer className="community-post-footer">
      <div>{post.status === 'verified' ? <span className="post-status verified"><CheckCircle2 size={13}/>{post.publicationKind === 'penelitian' ? t('Ditelaah', 'Reviewed') : t('Terverifikasi', 'Verified')}</span> : post.publicationKind === 'penelitian' && post.status === 'pending' ? <span className="post-status pending">{t('Menunggu telaah', 'Awaiting review')}</span> : post.type === 'rukyat' && post.status === 'pending' ? <span className="post-status pending">{t('Dalam tinjauan', 'Under review')}</span> : null}</div>
      <div className="community-post-actions">
        <button type="button" className={post.liked ? 'liked' : ''} aria-pressed={Boolean(post.liked)} aria-label={t('Sukai kiriman', 'Like post')} onClick={like} disabled={busy}><Heart size={17} fill={post.liked ? 'currentColor' : 'none'}/><span>{post.likes || 0}</span></button>
        <button type="button" aria-label={t('Buka komentar', 'Open comments')} onClick={() => onComments(post)}><MessageCircle size={17}/><span>{communityCommentCount(post)}</span></button>
        <button type="button" className="community-share-post" aria-label={t('Bagikan postingan', 'Share post')} onClick={() => onShare(post)}><Share2 size={17}/><span>{t('Bagikan', 'Share')}</span></button>
      </div>
    </footer>
  </article>;
}

export function PostDetail({ postId, inSheet = false, onClose, backTo = 'komunitas', backLabel, shareUrl = '', source = null }) {
  const { data, t, lang, tell, update, open } = usePFI();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingAllComments, setLoadingAllComments] = useState(false);
  const [manageMode, setManageMode] = useState('');
  const [manageDraft, setManageDraft] = useState({ title:'', body:'', category:'', confirmation:'' });
  const [manageError, setManageError] = useState('');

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

  const savePostEdit = async event => {
    event.preventDefault(); if (busy || !post) return;
    setBusy(true);setManageError('');
    try {
      const updated = await api(`/api/posts/${encodeURIComponent(post.id)}`, 'PUT', manageDraft);
      applyPost(updated);setManageMode('');tell(t('Kiriman diperbarui.','Post updated.'));
    } catch(error) { setManageError(error.message || t('Gagal memperbarui kiriman.','Could not update post.')); }
    finally { setBusy(false); }
  };
  const removePost = async event => {
    event.preventDefault(); if (busy || !post || manageDraft.confirmation !== 'HAPUS KIRIMAN') return;
    setBusy(true);setManageError('');
    try {
      const result = await api(`/api/posts/${encodeURIComponent(post.id)}`, 'DELETE', {confirmation:manageDraft.confirmation});
      update(current => ({posts:(current.posts||[]).filter(item=>item.id!==post.id)}));
      window.dispatchEvent(new CustomEvent('pfi:post-deleted',{detail:post.id}));
      setManageMode('');
      tell(result.cleanupRequired ? t('Kiriman dihapus; sebagian foto memerlukan pembersihan penyimpanan.','Post deleted; some photos need storage cleanup.') : t('Kiriman dihapus.','Post deleted.'));
      if (inSheet && onClose) onClose(); else go(backTo);
    } catch(error) { setManageError(error.message || t('Gagal menghapus kiriman.','Could not delete post.')); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (!manageMode) return undefined;
    const escape = event => { if (event.key === 'Escape' && !busy) setManageMode(''); };
    window.addEventListener('keydown',escape);
    return () => window.removeEventListener('keydown',escape);
  }, [manageMode,busy]);

  const requestResearchReview = async () => {
    if (busy || !post) return;
    setBusy(true);
    try {
      applyPost(await api(`/api/posts/${encodeURIComponent(post.id)}/research-review`, 'POST', {}));
      tell(t('Penelitian diajukan untuk penelaahan.','Research submitted for review.'));
    } catch (error) { tell(error.message || t('Pengajuan telaah gagal.','Could not request review.')); }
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
      <article className={`community-post community-post-detail ${post.type}`}><PostContent post={post} detail source={source || post.institution || null}/></article>
      <section className="community-detail-actions" aria-label={t('Interaksi kiriman', 'Post interactions')}>
        <button type="button" className={post.liked ? 'liked' : ''} aria-pressed={Boolean(post.liked)} onClick={like} disabled={busy}><Heart size={19} fill={post.liked ? 'currentColor' : 'none'}/>{post.likes || 0} {t('suka', 'likes')}</button>
        <span><MessageCircle size={19}/>{communityCommentCount(post)} {t('komentar', 'comments')}</span>
        <button type="button" className="community-share-post" aria-label={t('Bagikan postingan', 'Share post')} onClick={share}><Share2 size={18}/>{t('Bagikan', 'Share')}</button>
        {post.status === 'verified' && <span className="post-status verified"><CheckCircle2 size={14}/>{post.publicationKind === 'penelitian' ? t('Ditelaah', 'Reviewed') : t('Terverifikasi', 'Verified')}</span>}
      </section>
      {data.account && (post.authorId === data.account.id || data.account.role === 'owner') && <section className="community-manage-actions" aria-label={t('Pengelolaan kiriman','Post management')}>
        {post.institution || source ? <button type="button" className="btn secondary" onClick={()=>go(`lembaga/${(source || post.institution).slug}`)}>{t('Kelola lewat halaman lembaga','Manage on institution page')}</button> : <>
          {(data.account.role === 'owner' || !['pending','verified'].includes(post.status) || !['rukyat','penelitian'].includes(post.publicationKind || post.type)) && <button type="button" className="btn secondary" onClick={()=>{setManageDraft({title:post.title,body:post.body,category:post.category||'',confirmation:''});setManageError('');setManageMode('edit')}}><Pencil size={16}/>{t('Edit kiriman','Edit post')}</button>}
          <button type="button" className="btn secondary" onClick={()=>{setManageDraft({title:post.title,body:post.body,category:post.category||'',confirmation:''});setManageError('');setManageMode('delete')}}><Trash2 size={16}/>{t('Hapus kiriman','Delete post')}</button>
        </>}
      </section>}
      {post.publicationKind === 'penelitian' && <div className="community-review-note">
        {post.authorId === data.account?.id && ['', 'revision'].includes(post.status) && !post.group && <button type="button" className="btn secondary" disabled={busy} onClick={requestResearchReview}>{t('Ajukan telaah penelitian','Request research review')}</button>}
        {post.status === 'pending' && <p>{t('Menunggu telaah keilmuan; publikasi ini belum ditelaah.','Awaiting academic review; this publication has not been reviewed.')}</p>}
        {post.status === 'revision' && <p>{t('Peninjau meminta perbaikan. Penulis dapat mengajukan ulang setelah memperbaiki naskah.','Revisions requested. The author may resubmit after updating the work.')}</p>}
      </div>}
      {manageMode && createPortal(<div className="community-page community-social-page community-label-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setManageMode('')}}>
        <section className="community-label-sheet community-manage-sheet" role="dialog" aria-modal="true" aria-label={manageMode === 'edit' ? t('Edit kiriman','Edit post') : t('Hapus kiriman','Delete post')}>
          <header><h2>{manageMode === 'edit' ? t('Edit kiriman','Edit post') : t('Hapus kiriman','Delete post')}</h2><button type="button" onClick={()=>setManageMode('')} aria-label={t('Tutup','Close')} disabled={busy}><X size={20}/></button></header>
          <p>{manageMode === 'edit' ? t('Judul, isi dan kategori dapat diubah. Bukti observasi, waktu kegiatan, dan sumber tetap sebagaimana dilaporkan.','Title, text and category can change. Observation evidence, event time and source remain as recorded.') : t('Penghapusan permanen juga menghapus komentar dan lampiran.','Permanent deletion also removes comments and attachments.')}</p>
          <form onSubmit={manageMode==='edit'?savePostEdit:removePost}>
            {manageMode==='edit' ? <><label>{t('Judul','Title')}<input required minLength={3} maxLength={120} value={manageDraft.title} onChange={event=>setManageDraft({...manageDraft,title:event.target.value})}/></label><label>{t('Isi','Content')}<textarea required minLength={3} maxLength={4000} value={manageDraft.body} onChange={event=>setManageDraft({...manageDraft,body:event.target.value})}/></label><label>{t('Kategori','Category')}<select required value={manageDraft.category} onChange={event=>setManageDraft({...manageDraft,category:event.target.value})}><option value="">{t('Pilih kategori','Choose category')}</option>{COMMUNITY_CATEGORIES.map(([id,label,en])=><option key={id} value={id}>{t(label,en)}</option>)}</select></label></> : <label>{t('Ketik HAPUS KIRIMAN untuk mengonfirmasi','Type HAPUS KIRIMAN to confirm')}<input required value={manageDraft.confirmation} onChange={event=>setManageDraft({...manageDraft,confirmation:event.target.value})} autoComplete="off"/></label>}
            {manageError && <p role="alert">{manageError}</p>}
            <button className={`btn ${manageMode==='delete'?'danger':'primary'}`} type="submit" disabled={busy || (manageMode==='delete' && manageDraft.confirmation!=='HAPUS KIRIMAN')}>{manageMode==='edit'?t('Simpan perubahan','Save changes'):t('Hapus permanen','Delete permanently')}</button>
          </form>
        </section>
      </div>,document.body)}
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

function blankObservation(loc) { return { object: '', instrument: '', weather: '', result: '', lat: loc.lat ?? '', lon: loc.lon ?? '', observedAt: toLocalInputValue(new Date(), loc.offset), photo: null }; }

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

function CommunityFeed() {
  const { data, t, tell, loc, lang, update, open } = usePFI();
  const [tab, setTab] = useState('semua');
  const [section, setSection] = useState('forum');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  useEffect(() => {
    const receive = event => { if (event.detail === 'agenda') setSection('agenda'); };
    window.addEventListener('pfi:community-section', receive);
    return () => window.removeEventListener('pfi:community-section', receive);
  }, []);
  const [postCategory, setPostCategory] = useState('');
  useEffect(() => {
    const apply = category => { if (!validCommunityCategory(category)) return; setSection('forum');setTab('semua');setCategoryFilter(category); };
    apply(consumeCommunityCategory());
    const receive = event => apply(event.detail);
    window.addEventListener(COMMUNITY_CATEGORY_INTENT, receive);
    return () => window.removeEventListener(COMMUNITY_CATEGORY_INTENT, receive);
  }, []);
  const [posts, setPosts] = useState([]);
  const [serverEditorial, setServerEditorial] = useState(null);
  useEffect(() => { const removed = event => { setPosts(items => items.filter(item => item.id !== event.detail)); setServerEditorial(items => items?.filter(item => item.id !== event.detail) || null); }; window.addEventListener('pfi:post-deleted',removed);return () => window.removeEventListener('pfi:post-deleted',removed); }, []);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [showComposer, setShowComposer] = useState(false);
  const [commentPostId, setCommentPostId] = useState(null);
  useEffect(() => {
    if (!commentPostId && !showComposer) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = event => { if (event.key === 'Escape') setCommentPostId(null); };
    window.addEventListener('keydown', escape);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', escape); };
  }, [commentPostId, showComposer]);
  const [submitting, setSubmitting] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [newPost, setNewPost] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [postType, setPostType] = useState('diskusi');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [publisher, setPublisher] = useState('personal');
  useEffect(() => {
    if (!data.account) return;
    const draft = takeCalculationDraft();
    if (!draft) return;
    setSection('forum'); setPostType('diskusi'); setSelectedGroup('');
    setNewPostTitle(draft.title); setNewPost(draft.body);
    setPostCategory(validCommunityCategory(draft.category) ? draft.category : 'ilmu-falak');
    setShowComposer(true);
  }, [data.account?.id]);
  const [publishablePages, setPublishablePages] = useState([]);
  const [publisherError, setPublisherError] = useState('');
  const [rukyat, setRukyat] = useState(() => blankRukyat(loc));
  const [observation, setObservation] = useState(() => blankObservation(loc));
  const [reportGpsBusy, setReportGpsBusy] = useState(false);
  const locateReport = () => {
    setReportGpsBusy(true);
    deviceLocation().then(coords => {
      const point = { lat: Number(coords.latitude.toFixed(7)), lon: Number(coords.longitude.toFixed(7)) };
      if (postType === 'rukyat') setRukyat(current => ({ ...current, ...point }));
      else if (postType === 'observasi') setObservation(current => ({ ...current, ...point }));
      tell(t('Koordinat terisi dari perangkat. Pastikan ini benar-benar lokasi pengamatan.', 'Device coordinates filled. Confirm this is the actual observation location.'));
    }).catch(error => tell(error.message)).finally(() => setReportGpsBusy(false));
  };
  useEffect(() => {
    if (!showComposer || !['rukyat', 'observasi'].includes(postType)) return undefined;
    return onGrantedLocation(locateReport);
  }, [showComposer, postType]);
  const [organizers, setOrganizers] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventCursor, setEventCursor] = useState(null);
  const [eventLoading, setEventLoading] = useState(false);
  const [eventLoadError, setEventLoadError] = useState('');
  const [eventOpen, setEventOpen] = useState(false);
  const [eventBusy, setEventBusy] = useState(false);
  const [eventError, setEventError] = useState('');
  const [eventForm, setEventForm] = useState({ group:'', title:'', body:'', category:'', at:'', location:'' });

  useEffect(() => {
    let cancelled = false;
    api('/api/editorial-posts').then(items => { if (!cancelled) setServerEditorial(Array.isArray(items) ? items : []); })
      .catch(() => { if (!cancelled) setServerEditorial(null); });
    return () => { cancelled = true; };
  }, [reloadKey]);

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
    let active = true;
    if (!data.account) { setOrganizers([]); return undefined; }
    api('/api/community-events/organizers').then(rows => { if (active) setOrganizers(Array.isArray(rows) ? rows : []); }).catch(() => { if (active) setOrganizers([]); });
    return () => { active = false; };
  }, [data.account?.id]);

  const loadEvents = async (before = '') => {
    setEventLoading(true); setEventLoadError('');
    try {
      const result = await api(`/api/community-events${before ? `?before=${encodeURIComponent(before)}` : ''}`);
      setEvents(current => before ? [...current, ...(result.events || []).filter(item => !current.some(existing => existing.id === item.id))] : (result.events || []));
      setEventCursor(result.nextCursor || null);
    } catch (error) { setEventLoadError(error.message || t('Gagal memuat kegiatan.','Could not load events.')); }
    finally { setEventLoading(false); }
  };
  useEffect(() => { if (section === 'agenda') loadEvents(); }, [section]);

  const createEvent = async (event) => {
    event.preventDefault();
    setEventBusy(true); setEventError('');
    try {
      const time = observationTimestamp(eventForm.at, loc.offset);
      const body = { type:'diskusi', publicationKind:'agenda', category:eventForm.category, title:eventForm.title.trim(), body:eventForm.body.trim(), city:loc.city,
        details:{ eventAt:time.observedAt, eventLocation:eventForm.location.trim(), organizerGroup:eventForm.group } };
      const created = await api('/api/posts','POST',body);
      setPosts(current => [created,...current]); setEvents(current => [created,...current.filter(item=>item.id!==created.id)]); setEventForm({group:'',title:'',body:'',category:'',at:'',location:''}); setEventOpen(false);
      tell(t('Kegiatan publik diterbitkan.','Public event published.'));
    } catch (error) { setEventError(error.message || t('Kegiatan gagal disimpan.','Could not save the event.')); }
    finally { setEventBusy(false); }
  };

  useEffect(() => {
    if (!showComposer) return undefined;
    const escape = (event) => { if (event.key === 'Escape' && !submitting) setShowComposer(false); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [showComposer, submitting]);

  useEffect(() => {
    if (!commentPostId && !showComposer) return undefined;
    const escape = (event) => { if (event.key === 'Escape') setCommentPostId(null); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [commentPostId, showComposer]);

  const editorialPosts = useMemo(() => serverEditorial ?? posts.filter(post => ((post.publicationKind === 'redaksi' && post.authorRole === 'owner') || (post.type === 'panduan' && !post.authorId && post.author === 'Redaksi PFI'))), [serverEditorial,posts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return posts.filter((post) => {
      if (post.publicationKind === 'redaksi' || (post.type === 'panduan' && !post.authorId && post.author === 'Redaksi PFI')) return false;
      const kind = post.publicationKind || post.type;
      if (section === 'observatorium' ? !['rukyat','observasi'].includes(kind) : ['rukyat','observasi','agenda'].includes(kind)) return false;
      if (section === 'forum' && tab !== 'semua' && (post.publicationKind || post.type) !== tab) return false;
      if (categoryFilter && post.category !== categoryFilter) return false;
      if (!needle) return true;
      return [post.title, post.body, post.author, post.authorUsername, post.city].some((value) => String(value || '').toLocaleLowerCase().includes(needle));
    });
  }, [posts, tab, query, section, categoryFilter]);

  const openComposer = (type = 'diskusi') => {
    if (!data.account) { open('auth'); return; }
    if (type === 'redaksi' && data.account.role !== 'owner') return;
    setPostType(type); setPublisher('personal'); setPostCategory(''); setComposerError('');
    setPublishablePages([]);setPublisherError('');
    api('/api/institution-pages/publishable').then(result=>setPublishablePages(Array.isArray(result.pages)?result.pages:[])).catch(error=>setPublisherError(error.message));
    if (type === 'rukyat') setRukyat(blankRukyat(loc));
    if (type === 'observasi') setObservation(blankObservation(loc));
    setShowComposer(true);
  };

  const createPost = async (event) => {
    event.preventDefault();
    if (!data.account) { open('auth'); return; }
    if (!newPost.trim() || submitting) return;
    if (!validCommunityCategory(postCategory)) { setComposerError(t('Pilih kategori bidang ilmu terlebih dahulu.','Choose a field of study first.')); return; }
    setSubmitting(true); setComposerError('');
    try {
      const payload = {
        type: ['penelitian','artikel','observasi','redaksi'].includes(postType) ? 'diskusi' : postType,
        ...(['penelitian','artikel','observasi','redaksi'].includes(postType) ? { publicationKind: postType } : {}),
        category: postCategory,
        title: newPostTitle.trim() || newPost.trim().slice(0, 60),
        body: newPost.trim(), city: loc.city,
        ...(selectedGroup && postType !== 'redaksi' ? { groupId: selectedGroup, group: selectedGroup } : {}),
      };
      if (payload.title.length < 3) throw new Error(t('Judul harus minimal 3 karakter.', 'The title must be at least 3 characters.'));
      if (postType === 'observasi') {
        const zone = zoneForOffset(loc.offset);
        if (!zone) throw new Error(t('Pilih lokasi dengan zona waktu yang valid.', 'Choose a site with a valid time zone.'));
        const time = observationTimestamp(observation.observedAt, loc.offset);
        payload.details = { object: observation.object.trim(), instrument: observation.instrument.trim(), weather: observation.weather.trim(), result: observation.result.trim(), observedAt: time.observedAt, latitude: Number(observation.lat), longitude: Number(observation.lon) };
        if (!payload.details.object || !payload.details.instrument || !payload.details.weather || !payload.details.result) throw new Error(t('Lengkapi data observasi sebelum mengirim.','Complete the observation fields before submitting.'));
        if (observation.photo) payload.photo = await photoDataUrl(observation.photo);
      }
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
      const page = publishablePages.find(item => item.slug === publisher);
      if (publisher !== 'personal' && !page) throw new Error(t('Izin penerbitan lembaga tidak tersedia. Pilih ulang identitas penerbit.','Institution publishing permission is unavailable. Re-select the publisher.'));
      if (page && !['diskusi','tanya'].includes(postType)) throw new Error(t('Jenis publikasi ini hanya dapat dikirim atas nama akun pribadi.','This publication type requires a personal account.'));
      const created = page ? await api(`/api/institution-pages/${encodeURIComponent(page.slug)}/posts`, 'POST', {type:postType,title:payload.title,body:payload.body,city:payload.city,category:payload.category}) : await api('/api/posts', 'POST', payload);
      let photoWarning = '';
      const attachment = postType === 'rukyat' ? rukyat.photo : postType === 'observasi' ? observation.photo : null;
      if (attachment && !created.photo) {
        const upload = new FormData(); upload.append('photo', attachment);
        try { await api(`/api/posts/${created.id}/photo`, 'POST', upload); }
        catch (photoError) { photoWarning = `${t('Laporan tersimpan, tetapi foto gagal diunggah: ', 'Report saved, but photo upload failed: ')}${photoError.message}`; }
      }
      setPostCategory(''); setNewPost(''); setNewPostTitle(''); setSelectedGroup(''); setPublisher('personal'); setRukyat(blankRukyat(loc)); setObservation(blankObservation(loc));
      if (page) { setShowComposer(false); tell(t('Kiriman lembaga berhasil diterbitkan.','Institution post published.')); go(`lembaga/${page.slug}/${created.id}`); return; }
      setSection(['rukyat','observasi'].includes(postType) ? 'observatorium' : 'forum');
      setTab(['rukyat','observasi'].includes(postType) ? 'semua' : postType);
      if (postType === 'redaksi') setServerEditorial(items => items ? [created,...items.filter(item=>item.id!==created.id)].slice(0,24) : null);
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

  const sections = [
    ['forum', t('Forum Diskusi','Discussion forum'), t('Pertanyaan dan kajian','Questions and studies'), MessageCircle],
    ['observatorium', t('Observatorium','Observatory'), t('Data pengamatan','Observation data'), Telescope],
    ['kelompok', t('Kelompok & Lembaga','Groups & institutions'), t('Kelompok kajian dan direktori','Study groups and directory'), UsersRound],
    ['agenda', t('Agenda & Kegiatan','Events & activities'), t('Kegiatan publik dan agenda privat','Public and private events'), CalendarDays],
  ];
  const sectionLabel = sections.find(([id]) => id === section)?.[1];
  return <div className="page-wrap community-page community-social-page community-knowledge page-enter">
    <header className="knowledge-intro"><span>{t('RUANG KEILMUAN PFI','PFI KNOWLEDGE SPACE')}</span><h1>{t('Forum Ilmu Falak & Astronomi Islam','Falaq & Islamic Astronomy Forum')}</h1><p>{t('Belajar, berdiskusi, meneliti, mengamati, dan berkolaborasi.','Learn, discuss, research, observe, and collaborate.')}</p></header>
    <nav className="knowledge-sections" aria-label={t('Ruang Komunitas','Community sections')}>
      {sections.map(([id,label,description,Icon]) => <button key={id} type="button" aria-current={section === id ? 'page' : undefined} className={section === id ? 'active' : ''} onClick={() => { setSection(id); setTab('semua'); setQuery(''); setCategoryFilter(''); }}><Icon size={21}/><span><b>{label}</b><small>{description}</small></span><ChevronRight size={16}/></button>)}
    </nav>
    <EditorialRail posts={editorialPosts} t={t}/>
    <section className="knowledge-content" aria-label={sectionLabel}>
      <header className="knowledge-content-head"><div><span>{t('KOMUNITAS PFI','PFI COMMUNITY')}</span><h2>{sectionLabel}</h2></div>
        {data.account && ['forum','observatorium'].includes(section) && <button type="button" className="btn primary" aria-label={t('Buat kiriman baru','Create new post')} onClick={() => openComposer(section === 'observatorium' ? 'observasi' : 'diskusi')}><Plus size={18}/>{section === 'observatorium' ? t('Catat observasi','Record observation') : t('Tulis publikasi','Write publication')}</button>}
      </header>
      {['forum','observatorium'].includes(section) && <>
        <label className="community-search"><Search size={18}/><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Cari judul, penulis, atau lokasi…','Search title, author, or location…')} aria-label={t('Cari kiriman','Search posts')}/>{query && <button type="button" onClick={() => setQuery('')} aria-label={t('Hapus pencarian','Clear search')}><X size={16}/></button>}</label>
        <div className="knowledge-filter-row">
          {section === 'forum' && <label>{t('Jenis publikasi','Publication type')}<select value={tab} onChange={(event) => setTab(event.target.value)}><option value="semua">{t('Semua jenis','All types')}</option><option value="diskusi">{t('Diskusi','Discussion')}</option><option value="tanya">{t('Pertanyaan','Questions')}</option><option value="penelitian">{t('Penelitian','Research')}</option><option value="artikel">{t('Artikel','Article')}</option>{data.account?.role === 'owner' && <option value="redaksi">{t('Redaksi PFI','PFI Editorial')}</option>}</select></label>}
          <label>{t('Bidang ilmu','Field of study')}<select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">{t('Semua kategori','All categories')}</option>{COMMUNITY_CATEGORIES.map(([id,label,en]) => <option key={id} value={id}>{t(label,en)}</option>)}</select></label>
        </div>
        {loadError && <div className="community-load-warning" role="alert"><span>{loadError}</span><button type="button" onClick={() => setReloadKey((value) => value + 1)}>{t('Coba lagi', 'Try again')}</button></div>}
        {loading ? <div className="community-state"><span className="loading-orbit"/><b>{t('Memuat publikasi…','Loading publications…')}</b></div> : filtered.length === 0 ? <div className="community-state empty"><MessageCircle size={30}/><b>{query ? t('Tidak ada hasil','No results') : t('Belum ada publikasi','No publications yet')}</b><p>{t('Coba kata kunci lain atau mulai publikasi yang relevan.','Try another search or start a relevant publication.')}</p></div> : <div className="community-feed">{filtered.map((post) => <PostCard key={post.id} post={post} onLike={likePost} onComments={openComments} onShare={sharePost} busy={busyId === post.id}/>)}</div>}
      </>}
      {section === 'observatorium' && <button type="button" className="explore-item" onClick={() => go('laporan')}><span className="explore-icon"><FileText size={20}/></span><span><b>{t('Arsip laporan rukyat','Crescent report archive')}</b><small>{t('Riwayat dan ekspor data pengamatan','History and data export')}</small></span><ChevronRight size={18}/></button>}
      {section === 'kelompok' && <><GroupManager/><button type="button" className="explore-item" onClick={() => go('lembaga')}><span className="explore-icon"><UsersRound size={20}/></span><span><b>{t('Direktori lembaga','Institution directory')}</b><small>{t('Pesantren, organisasi, dan observatorium','Pesantren, organizations, and observatories')}</small></span><ChevronRight size={18}/></button></>}
      {section === 'agenda' && <>
        {organizers.length > 0 && <button type="button" className="btn primary" onClick={() => setEventOpen(value => !value)}>{eventOpen ? t('Tutup formulir','Close form') : t('Terbitkan kegiatan','Publish event')}</button>}
        {eventOpen && <form className="knowledge-event-form" onSubmit={createEvent}>
          <label>{t('Penyelenggara','Organizer')}<select required value={eventForm.group} onChange={e=>setEventForm({...eventForm,group:e.target.value})}><option value="">{t('Pilih kelompok','Choose group')}</option>{organizers.map(group=><option value={group.id} key={group.id}>{group.name}</option>)}</select></label>
          <label>{t('Kategori bidang ilmu','Field of study')}<select required value={eventForm.category} onChange={e=>setEventForm({...eventForm,category:e.target.value})}><option value="">{t('Pilih kategori','Choose category')}</option>{COMMUNITY_CATEGORIES.map(([id,label,en])=><option key={id} value={id}>{t(label,en)}</option>)}</select></label>
          <label>{t('Judul kegiatan','Event title')}<input required minLength={3} maxLength={120} value={eventForm.title} onChange={e=>setEventForm({...eventForm,title:e.target.value})}/></label>
          <label>{t('Waktu kegiatan (lokal)','Event time (local)')}<input required type="datetime-local" value={eventForm.at} onChange={e=>setEventForm({...eventForm,at:e.target.value})}/></label>
          <label>{t('Lokasi kegiatan','Event location')}<input required maxLength={120} value={eventForm.location} onChange={e=>setEventForm({...eventForm,location:e.target.value})}/></label>
          <label>{t('Keterangan','Description')}<textarea required minLength={3} maxLength={5000} value={eventForm.body} onChange={e=>setEventForm({...eventForm,body:e.target.value})}/></label>
          {eventError && <p role="alert">{eventError}</p>}
          <button type="submit" className="btn primary" disabled={eventBusy}>{t('Terbitkan kegiatan','Publish event')}</button>
        </form>}
        <div className="knowledge-agendas">{[...events].sort((a,b)=>String(a.eventAt).localeCompare(String(b.eventAt))).map(post=><article key={post.id}><b>{post.title}</b><span>{post.eventAt ? new Date(post.eventAt).toLocaleString(lang==='en'?'en-GB':'id-ID') : ''} · {post.eventLocation}</span><p>{post.body}</p><button type="button" onClick={()=>go(`komunitas/${post.id}`)}>{t('Lihat kegiatan','View event')}<ChevronRight size={16}/></button></article>)}</div>
        {eventLoadError && <p role="alert">{eventLoadError} <button type="button" onClick={()=>loadEvents()}>{t('Coba lagi','Retry')}</button></p>}
        {!eventLoading && !eventLoadError && events.length===0 && <p className="knowledge-empty">{t('Belum ada kegiatan publik.','No public events yet.')}</p>}
        {eventLoading && <p role="status">{t('Memuat kegiatan…','Loading events…')}</p>}
        {eventCursor && <button type="button" className="btn secondary" disabled={eventLoading} onClick={()=>loadEvents(eventCursor)}>{t('Muat kegiatan lainnya','Load more events')}</button>}
        {data.account && (data.agendas || []).length > 0 && <details><summary>{t('Agenda privat kelompok saya','My private group agendas')}</summary><div className="knowledge-agendas">{data.agendas.map(agenda=><article key={agenda.id}><b>{agenda.title}</b><span>{agenda.date} · {agenda.location}</span><p>{agenda.body}</p></article>)}</div></details>}
      </>}

    </section>

    {data.account && showComposer && createPortal(<div className="community-page community-social-page community-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setShowComposer(false); }}>
      <section className="community-compose-card" role="dialog" aria-modal="true" aria-labelledby="community-composer-title">
        <header><div><span>{t('KIRIMAN BARU', 'NEW POST')}</span><h2 id="community-composer-title">{postType === 'redaksi' ? t('Redaksi PFI', 'PFI Editorial') : postType === 'rukyat' ? t('Laporan pengamatan', 'Observation report') : postType === 'tanya' ? t('Ajukan pertanyaan', 'Ask a question') : t('Mulai diskusi', 'Start a discussion')}</h2></div><button type="button" onClick={() => setShowComposer(false)} disabled={submitting} aria-label={t('Tutup composer', 'Close composer')}><X size={21}/></button></header>
        <form onSubmit={createPost} className="community-composer">
          {parseCalculationBody(newPost, newPostTitle) && <p className="field-warning" role="status">{t('Hasil perhitungan adalah simulasi, bukan laporan pengamatan terverifikasi. Tinjau angka dan sumber sebelum menerbitkan.','Calculation results are simulations, not verified observations. Review figures and sources before publishing.')}</p>}
          <div className="community-type-picker">{(section === 'observatorium' ? [
            ['observasi', 'Observasi umum', 'General observation', Telescope], ['rukyat', 'Laporan Rukyat', 'Crescent report', Telescope],
          ] : [
            ['diskusi', 'Diskusi', 'Discussion', MessageCircle], ['tanya', 'Tanya', 'Question', HelpCircle], ['penelitian', 'Penelitian', 'Research', FileText], ['artikel', 'Artikel', 'Article', FileText],
            ...(data.account.role === 'owner' ? [['redaksi','Redaksi PFI','PFI Editorial',FileText]] : []),
          ]).map(([id, label, en, Icon]) => <button key={id} type="button" className={postType === id ? 'active' : ''} aria-pressed={postType === id} onClick={() => { setPostType(id); if (!['diskusi','tanya'].includes(id)) {setPublisher('personal');setSelectedGroup('');} setComposerError(''); }}><Icon size={17}/>{t(label, en)}</button>)}</div>
          {['diskusi','tanya'].includes(postType) && <div className="field"><label htmlFor="post-publisher">{t('Terbitkan sebagai','Publish as')}</label><select id="post-publisher" value={publisher} onChange={event=>{setPublisher(event.target.value);setSelectedGroup('')}}><option value="personal">{t('Profil pribadi','Personal profile')} · {data.account.name}</option>{publishablePages.map(page=><option key={page.id} value={page.slug}>{t('Lembaga','Institution')} · {page.name}</option>)}</select><small className="field-hint">{t('Kiriman lembaga menggunakan nama halaman resmi; akun Anda tetap tercatat sebagai pengirim.','Institution posts display the official page; your account remains the recorded publisher.')}</small>{publisherError&&<small role="alert">{publisherError}</small>}</div>}
          <div className="field"><label htmlFor="post-category">{t('Bidang ilmu (wajib)','Field of study (required)')}</label><select id="post-category" value={postCategory} onChange={(event) => setPostCategory(event.target.value)} required><option value="">{t('Pilih kategori','Choose category')}</option>{COMMUNITY_CATEGORIES.map(([id,label,en]) => <option key={id} value={id}>{t(label,en)}</option>)}</select></div>
          <div className="field community-title"><label htmlFor="post-title">{t('Judul (opsional)', 'Title (optional)')}</label><input id="post-title" value={newPostTitle} onChange={(event) => setNewPostTitle(event.target.value)} maxLength={120} placeholder={t('Ringkas topik kiriman', 'Summarize the topic')}/></div>
          <div className="field community-notes"><label htmlFor="post-body">{t('Apa yang ingin Anda bagikan?', 'What would you like to share?')}</label><textarea id="post-body" autoFocus value={newPost} onChange={(event) => setNewPost(event.target.value)} placeholder={t('Tuliskan catatan secara jelas dan bermanfaat…', 'Write a clear and useful note…')} minLength={3} maxLength={4000} required rows={4}/><small className="field-hint">{newPost.length}/4000</small></div>
          {parseCalculationBody(newPost, newPostTitle) && <div className="calculation-compose-preview"><b>{t('Pratinjau tampilan kiriman', 'Post preview')}</b><CalculationPostBody body={newPost} title={newPostTitle} t={t}/></div>}
          {canChooseGroup.length > 0 && publisher === 'personal' && postType !== 'redaksi' && <div className="field"><label htmlFor="post-group">{t('Kelompok (opsional)', 'Group (optional)')}</label><select id="post-group" value={selectedGroup} onChange={(event) => setSelectedGroup(event.target.value)}><option value="">{t('Tanpa kelompok', 'No group')}</option>{canChooseGroup.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></div>}
          {['rukyat','observasi'].includes(postType) && <div className="report-gps-action"><button type="button" className="btn secondary" onClick={locateReport} disabled={reportGpsBusy}><MapPin size={16}/>{reportGpsBusy ? t('Mencari GPS…','Locating…') : t('Isi koordinat dari GPS','Fill coordinates from GPS')}</button><small>{t('Periksa kembali: lokasi perangkat harus sama dengan lokasi pengamatan.','Check that the device location matches the actual observation site.')}</small></div>}
          {postType === 'observasi' && <div className="rukyat-form-grid">
            <div className="field"><label htmlFor="obs-object">{t('Objek langit','Celestial object')}</label><input id="obs-object" required maxLength={120} value={observation.object} onChange={e=>setObservation({...observation,object:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-time">{t('Waktu lokal pengamatan','Local observation time')}</label><input id="obs-time" required type="datetime-local" value={observation.observedAt} onChange={e=>setObservation({...observation,observedAt:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-lat">Latitude</label><input id="obs-lat" required type="number" step="any" min="-90" max="90" value={observation.lat} onChange={e=>setObservation({...observation,lat:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-lon">Longitude</label><input id="obs-lon" required type="number" step="any" min="-180" max="180" value={observation.lon} onChange={e=>setObservation({...observation,lon:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-instrument">{t('Instrumen','Instrument')}</label><input id="obs-instrument" required maxLength={180} value={observation.instrument} onChange={e=>setObservation({...observation,instrument:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-weather">{t('Kondisi langit','Sky conditions')}</label><input id="obs-weather" required maxLength={100} value={observation.weather} onChange={e=>setObservation({...observation,weather:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-result">{t('Hasil pengamatan','Observation result')}</label><input id="obs-result" required maxLength={300} value={observation.result} onChange={e=>setObservation({...observation,result:e.target.value})}/></div>
            <div className="field"><label htmlFor="obs-photo">{t('Foto dokumentasi (opsional, maks. 3 MB)','Documentation photo (optional, max. 3 MB)')}</label><input id="obs-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file?.size>3*1024*1024){tell(t('Foto maksimal 3 MB.','Photo must be under 3 MB.'));e.target.value='';return;}setObservation({...observation,photo:file||null})}}/></div>
          </div>}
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
          <button type="submit" className="community-submit" disabled={submitting || newPost.trim().length < 3 || !validCommunityCategory(postCategory)}><Send size={17}/>{submitting ? t('Mengirim…', 'Sending…') : postType === 'rukyat' ? t('Kirim untuk ditinjau', 'Submit for review') : postType === 'tanya' ? t('Kirim pertanyaan', 'Send question') : t('Publikasikan diskusi', 'Publish discussion')}</button>
        </form>
      </section>
    </div>, document.body)}

    {commentPostId && createPortal(<div className="community-page community-social-page community-comment-sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setCommentPostId(null); }}>
      <section className="community-comment-sheet" role="dialog" aria-modal="true" aria-labelledby="community-comment-sheet-title">
        <header className="community-comment-sheet-header">
          <div><span>{t('PERCAKAPAN', 'CONVERSATION')}</span><h2 id="community-comment-sheet-title">{t('Komentar', 'Comments')}</h2></div>
          <button type="button" onClick={() => setCommentPostId(null)} aria-label={t('Tutup komentar', 'Close comments')}><X size={21}/></button>
        </header>
        <PostDetail postId={commentPostId} inSheet onClose={() => setCommentPostId(null)}/>
      </section>
    </div>, document.body)}


  </div>;
}

export default function Komunitas() {
  const { route } = usePFI();
  const match = String(route || '').match(/^komunitas\/([a-zA-Z0-9_-]+)$/);
  return match ? <PostDetail postId={match[1]}/> : <CommunityFeed/>;
}
