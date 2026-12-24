import React, { useCallback, useEffect, useState } from 'react';
import { usePFI } from '../state.jsx';
import { api } from '../lib/api.js';
import DeletionManager from '../components/DeletionManager.jsx';
import {
  CalendarDays, ClipboardList, FileText, MapPin, RefreshCw, ShieldCheck, UserRound,
} from 'lucide-react';

const REVIEW_ROLES = new Set(['reviewer', 'admin', 'owner']);
const noteKey = (entity, item) => `${entity}:${item.id}`;

function dateLabel(value, lang) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(lang === 'en' ? 'en-GB' : 'id-ID');
}

export default function Moderasi() {
  const { data, t, tell } = usePFI();
  const [accounts, setAccounts] = useState([]);
  const [posts, setPosts] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const allowed = REVIEW_ROLES.has(data.account?.role);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api('/api/moderation');
      setAccounts(Array.isArray(result?.accounts) ? result.accounts : []);
      setPosts(Array.isArray(result?.posts) ? result.posts : []);
    } catch (reason) {
      setError(reason.message || t('Gagal memuat antrean moderasi.', 'Unable to load the moderation queue.'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (allowed) load();
    else setLoading(false);
  }, [allowed, load]);

  const decide = async (entity, item, decision) => {
    if (busy) return;
    const key = noteKey(entity, item);
    const note = (notes[key] || '').trim();
    if (note.length < 8 || note.length > 1000) {
      tell(t('Catatan pemeriksaan harus 8–1.000 karakter.', 'Review note must be 8–1,000 characters.'));
      return;
    }
    setBusy(key);
    try {
      await api(`/api/moderation/${entity}/${encodeURIComponent(item.id)}`, 'POST', { decision, note });
      tell(t('Keputusan moderasi berhasil disimpan.', 'Moderation decision saved.'));
      if (entity === 'users') setAccounts(current => current.filter(row => row.id !== item.id));
      else setPosts(current => current.filter(row => row.id !== item.id));
      setNotes(current => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    } catch (reason) {
      tell(reason.message || t('Keputusan moderasi gagal disimpan.', 'Unable to save the moderation decision.'));
    } finally {
      setBusy('');
    }
  };

  const noteField = (entity, item) => {
    const key = noteKey(entity, item);
    const label = item.name || item.title || item.id;
    return <label className="field">
      <span>{t('Catatan pemeriksaan (wajib, 8–1.000 karakter)', 'Review note (required, 8–1,000 characters)')}</span>
      <textarea
        rows={3}
        maxLength={1000}
        aria-label={`${t('Catatan untuk ', 'Note for ')}${label}`}
        value={notes[key] || ''}
        onChange={event => setNotes(current => ({ ...current, [key]: event.target.value }))}
        placeholder={t('Tuliskan dasar keputusan atau bukti yang perlu dilengkapi…', 'Explain the decision or evidence needed…')}
      />
    </label>;
  };

  const actions = (entity, item) => {
    const key = noteKey(entity, item);
    return <div className="validation-actions">
      <button type="button" className="btn primary" disabled={Boolean(busy)} onClick={() => decide(entity, item, 'verified')}>
        {t('Verifikasi', 'Verify')}
      </button>
      <button type="button" className="btn secondary" disabled={Boolean(busy)} onClick={() => decide(entity, item, 'revision')}>
        {t('Minta revisi', 'Request revision')}
      </button>
      {busy === key && <span>{t('Menyimpan…', 'Saving…')}</span>}
    </div>;
  };

  if (!allowed) return <div className="page-wrap">
    <section className="card"><div className="card-body">
      <h2>{t('Akses terbatas', 'Restricted access')}</h2>
      <p>{t('Halaman ini hanya untuk Reviewer, Administrator, atau Owner/Superuser.', 'This page is only for Reviewers, Administrators, or Owners/Superusers.')}</p>
    </div></section>
  </div>;

  const total = accounts.length + posts.length;
  return <div className="page-wrap pfi-policy-page">
    <header className="policy-hero">
      <div className="policy-hero-icon"><ShieldCheck size={23} /></div>
      <div className="eyebrow"><i />{t('MODERASI INTERNAL', 'INTERNAL MODERATION')}</div>
      <h1>{t('Moderasi Platform', 'Platform Moderation')}</h1>
      <p>{t('Tinjau verifikasi akun, laporan rukyat, dan penelitian yang diajukan untuk telaah.', 'Review account verification, rukyat reports, and research submitted for review.')}</p>
    </header>
    <div className="policy-boundary"><ClipboardList size={18} /><p>{t('Jangan meninjau pengajuan sendiri atau kasus dengan konflik kepentingan. Catatan pemeriksaan wajib disertakan.', 'Do not review your own submission or a case with a conflict of interest. A review note is required.')}</p></div>
    <DeletionManager />
    <div className="validation-toolbar">
      <b>{t('Antrean moderasi', 'Moderation queue')} · {total}</b>
      <button type="button" className="btn secondary" onClick={load} disabled={loading || Boolean(busy)}><RefreshCw size={15} />{t('Muat ulang', 'Refresh')}</button>
    </div>
    {loading && <div className="card"><div className="card-body">{t('Memuat antrean moderasi…', 'Loading moderation queue…')}</div></div>}
    {error && <div className="policy-boundary" role="alert"><p>{error}</p></div>}
    {!loading && !error && total === 0 && <div className="card"><div className="card-body"><b>{t('Belum ada yang menunggu moderasi.', 'Nothing is waiting for moderation.')}</b><p>{t('Pengajuan verifikasi akun, rukyat, dan penelitian akan muncul di sini.', 'Account, rukyat, and research submissions will appear here.')}</p></div></div>}

    <section aria-labelledby="account-review-heading">
      <div className="validation-toolbar"><b id="account-review-heading">{t('Verifikasi akun', 'Account verification')} · {accounts.length}</b></div>
      <div className="validation-list">{accounts.map(account => <article className="card validation-card" key={`users:${account.id}`}>
        <div className="validation-card-head"><div><div className="eyebrow">{t('VERIFIKASI AKUN', 'ACCOUNT VERIFICATION')}</div><h2>{account.name}</h2></div><span className="pill pending">{t('Menunggu', 'Pending')}</span></div>
        <div className="validation-details">
          {account.org && <p><UserRound size={15} /><span>{account.org}</span></p>}
          {account.evidence && <p><FileText size={15} /><span>{account.evidence}</span></p>}
          {account.created && <p><CalendarDays size={15} /><span>{dateLabel(account.created, data.lang)}</span></p>}
        </div>
        {noteField('users', account)}
        {actions('users', account)}
      </article>)}</div>
      {!loading && !error && accounts.length === 0 && <p>{t('Tidak ada verifikasi akun yang menunggu.', 'No account verification is waiting.')}</p>}
    </section>

    <section aria-labelledby="report-review-heading">
      <div className="validation-toolbar"><b id="report-review-heading">{t('Rukyat & penelitian', 'Rukyat & research')} · {posts.length}</b></div>
      <div className="validation-list">{posts.map(post => <article className="card validation-card" key={`posts:${post.id}`}>
        <div className="validation-card-head"><div><div className="eyebrow">{post.publicationKind === 'penelitian' ? t('TELAAH PENELITIAN', 'RESEARCH REVIEW') : t('LAPORAN RUKYAT', 'RUKYAT REPORT')}</div><h2>{post.title || post.id}</h2></div><span className="pill pending">{t('Menunggu', 'Pending')}</span></div>
        <div className="validation-details">
          {post.author && <p><UserRound size={15} /><span>{post.author}{post.authorUsername ? ` (@${post.authorUsername})` : ''}</span></p>}
          {post.body && <p><FileText size={15} /><span>{post.body}</span></p>}
          {post.city && <p><MapPin size={15} /><span>{post.city}</span></p>}
          {post.date && <p><CalendarDays size={15} /><span>{dateLabel(post.date, data.lang)}</span></p>}
        </div>
        {noteField('posts', post)}
        {actions('posts', post)}
      </article>)}</div>
      {!loading && !error && posts.length === 0 && <p>{t('Tidak ada rukyat atau penelitian yang menunggu.', 'No rukyat or research is waiting.')}</p>}
    </section>
  </div>;
}
