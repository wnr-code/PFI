import React, { useEffect, useState } from 'react';
import { ArrowRight, MessageCircle, RefreshCw, UsersRound, X } from 'lucide-react';
import { usePFI, go } from '../state.jsx';
import { api, offlineGet, offlineStore } from '../lib/api.js';
import { shareCommunityPost } from '../lib/community-share.js';
import { PostCard, PostDetail } from '../pages/Komunitas.jsx';

/**
 * The observatory home page leads with the same public threads as Community.
 * Keeping this component on the existing post contract avoids a second feed or
 * a second set of authorization rules for likes and comments.
 */
export default function ObservatoryThreadFeed() {
  const { data, t, tell, update, open } = usePFI();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState('');
  const [commentPostId, setCommentPostId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const response = await api('/api/posts');
        const value = Array.isArray(response) ? response : [];
        await offlineStore('posts', value);
        if (!cancelled) setPosts(value);
      } catch (reason) {
        const cached = await offlineGet('posts');
        if (!cancelled) {
          setPosts(Array.isArray(cached) ? cached : []);
          setError(reason?.message || t('Thread observasi gagal dimuat.', 'Observation threads could not be loaded.'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [data.account?.id, data.lang, reloadKey]);

  useEffect(() => {
    if (!commentPostId) return undefined;
    const escape = (event) => { if (event.key === 'Escape') setCommentPostId(null); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [commentPostId]);

  const likePost = async (post) => {
    if (!data.account) { open('auth'); return; }
    if (busyId) return;
    setBusyId(post.id);
    try {
      const updated = await api(`/api/posts/${encodeURIComponent(post.id)}/like`, 'POST', { liked: !post.liked });
      const next = posts.map((item) => item.id === updated.id ? {
        ...item, ...updated,
        comments: updated.comments === undefined ? item.comments : updated.comments,
      } : item);
      setPosts(next);
      update({ posts: next });
      await offlineStore('posts', next);
    } catch (reason) {
      tell(reason?.message || t('Like gagal disimpan.', 'Could not save the like.'));
    } finally { setBusyId(''); }
  };

  const sharePost = async (post) => {
    const result = await shareCommunityPost(post, globalThis.location);
    if (result.status === 'copied') tell(t('Tautan thread disalin.', 'Thread link copied.'));
    else if (result.status === 'manual') tell(`${t('Salin tautan ini:', 'Copy this link:')} ${result.url}`);
  };

  const visiblePosts = posts.slice(0, 6);
  return <section className="observatory-thread-section community-page community-social-page" aria-labelledby="observatory-thread-title">
    <header className="observatory-thread-header">
      <div>
        <span className="section-kicker">{t('THREAD OBSERVASI', 'OBSERVATION THREADS')}</span>
        <h2 id="observatory-thread-title">{t('Thread pengamatan', 'Observation threads')}</h2>
        <p>{t('Diskusi, pertanyaan, dan catatan lapangan dari pengamat—pusat ruang observasi Anda.', 'Discussions, questions, and field notes from observers—the center of your observatory space.')}</p>
      </div>
      <button type="button" className="text-action" onClick={() => go('komunitas')}>
        <UsersRound size={16}/>{t('Buka Komunitas', 'Open Community')}<ArrowRight size={15}/>
      </button>
    </header>

    {error && <div className="observatory-thread-warning" role="alert">
      <span>{error}</span>
      <button type="button" onClick={() => setReloadKey((value) => value + 1)}><RefreshCw size={14}/>{t('Coba lagi', 'Try again')}</button>
    </div>}

    {loading ? <div className="community-state observatory-thread-state"><span className="loading-orbit"/><b>{t('Memuat thread…', 'Loading threads…')}</b></div> : visiblePosts.length ? <div className="community-feed observatory-thread-feed">
      {visiblePosts.map((post) => <PostCard
        key={post.id}
        post={post}
        onLike={likePost}
        onComments={(item) => setCommentPostId(item.id)}
        onShare={sharePost}
        busy={busyId === post.id}
      />)}
    </div> : <div className="community-state empty observatory-thread-state">
      <MessageCircle size={30}/>
      <b>{t('Belum ada thread pengamatan', 'No observation threads yet')}</b>
      <p>{t('Buka Komunitas untuk membaca dan memulai percakapan dengan pengamat lain.', 'Open Community to read and start a conversation with other observers.')}</p>
      <button type="button" className="btn secondary" onClick={() => data.account ? go('komunitas') : open('auth')}>
        {data.account ? t('Buka Komunitas', 'Open Community') : t('Masuk untuk berdiskusi', 'Sign in to discuss')}
      </button>
    </div>}

    {commentPostId && <div className="community-comment-sheet-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setCommentPostId(null); }}>
      <section className="community-comment-sheet" role="dialog" aria-modal="true" aria-labelledby="observatory-comment-title">
        <header className="community-comment-sheet-header">
          <div><span>{t('PERCAKAPAN', 'CONVERSATION')}</span><h2 id="observatory-comment-title">{t('Komentar', 'Comments')}</h2></div>
          <button type="button" onClick={() => setCommentPostId(null)} aria-label={t('Tutup komentar', 'Close comments')}><X size={21}/></button>
        </header>
        <PostDetail postId={commentPostId} inSheet onClose={() => setCommentPostId(null)}/>
      </section>
    </div>}
  </section>;
}
