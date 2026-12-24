import React, { useState } from 'react';
import { Building2, FileText, RefreshCw, ShieldCheck, Trash2, UserRound, X } from 'lucide-react';
import { usePFI } from '../state.jsx';
import { api } from '../lib/api.js';

const EMPTY = { users: [], posts: [], comments: [], photos: [], institutions: [], agendas: [] };
const GROUPS = [
  ['users', 'Akun pengguna', 'users'],
  ['posts', 'Postingan', 'posts'],
  ['comments', 'Komentar', 'comments'],
  ['photos', 'Foto', 'photos'],
  ['institutions', 'Lembaga', 'institutions'],
  ['agendas', 'Agenda', 'agendas'],
];

function labelFor(key, item) {
  if (key === 'users') return item.name || item.username || item.id;
  if (key === 'institutions') return item.name || item.id;
  if (key === 'posts' || key === 'agendas') return item.title || item.id;
  if (key === 'comments') return item.text || item.id;
  return `${item.mime || 'Foto'} · ${item.id}`;
}

export default function DeletionManager() {
  const { data, t, tell } = usePFI();
  const [open, setOpen] = useState(false);
  const [overview, setOverview] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditRows, setAuditRows] = useState([]);
  const isOwner = data.account?.role === 'owner';

  const load = async () => {
    setLoading(true); setError('');
    try {
      const result = await api('/api/deletion/owner');
      setOverview({ ...EMPTY, ...(result || {}) });
    } catch (reason) { setError(reason.message || t('Gagal memuat data penghapusan.', 'Unable to load deletion data.')); }
    finally { setLoading(false); }
  };
  const openPanel = () => { setOpen(true); load(); };
  const loadAudit = async () => { try { setAuditRows(await api('/api/post-management/audit'));setAuditOpen(true); } catch (error) { setError(error.message); } };
  const choose = (kind, entity, item) => { setTarget({ kind, entity, item }); setConfirmation(''); setError(''); };
  const expected = target?.kind === 'user' ? 'HAPUS AKUN PENGGUNA' : 'HAPUS KONTEN';

  const confirm = async (event) => {
    event.preventDefault();
    if (!target || busy || confirmation !== expected) return;
    setBusy(true); setError('');
    const key = target.kind === 'user' ? 'users' : target.entity;
    try {
      const path = target.kind === 'user'
        ? `/api/users/${encodeURIComponent(target.item.id)}`
        : `/api/content/${target.entity}/${encodeURIComponent(target.item.id)}`;
      const result = await api(path, 'DELETE', { confirmation: expected });
      setOverview(current => ({
        ...current,
        [key]: (current[key] || []).filter(item => item.id !== target.item.id),
      }));
      setTarget(null); setConfirmation('');
      tell(result.warning || (result.ok === false ? t('Data telah dihapus, tetapi pembersihan penyimpanan perlu ditindaklanjuti.', 'Data was deleted, but storage cleanup needs follow-up.') : t('Satu item berhasil dihapus permanen.', 'One item was permanently deleted.')));
    } catch (reason) { setError(reason.message || t('Penghapusan gagal. Data belum diubah.', 'Deletion failed; data was not changed.')); }
    finally { setBusy(false); }
  };

  if (!isOwner) return null;
  return <section className="deletion-manager" aria-labelledby="deletion-manager-title">
    <div className="deletion-manager-heading"><span><ShieldCheck size={20}/></span><div><small>OWNER ONLY · SATU PER SATU</small><h2 id="deletion-manager-title">{t('Penghapusan permanen', 'Permanent deletion')}</h2><p>{t('Hapus akun atau konten satu per satu dengan konfirmasi. Lembaga terkait Owner tidak ikut cascade melalui penghapusan akun.', 'Delete each account or content item individually with confirmation. Owner-related institutions do not cascade through account deletion.')}</p></div><button type="button" className="btn secondary" onClick={openPanel} disabled={busy}><Trash2 size={16}/>{t('Kelola penghapusan', 'Manage deletion')}</button></div>
    {open && <div className="deletion-manager-panel">
      <header><div><b>{t('Pilih satu item untuk dihapus', 'Choose one item to delete')}</b><small>{t('Tidak ada tindakan massal. Penghapusan lembaga dan kontennya dilakukan terpisah.', 'No bulk action. Institution and content deletion is handled separately.')}</small></div><button type="button" onClick={()=>setOpen(false)} aria-label={t('Tutup panel penghapusan', 'Close deletion panel')} disabled={busy}><X size={18}/></button></header>
      <div className="deletion-manager-tools"><button type="button" className="btn secondary" onClick={load} disabled={loading || busy}><RefreshCw size={15}/>{t('Muat ulang', 'Refresh')}</button><button type="button" className="btn secondary" onClick={loadAudit}>{t('Riwayat pengelolaan kiriman','Post management audit')}</button></div>
      {auditOpen && <section className="deletion-group" aria-label={t('Riwayat tindakan owner','Owner action history')}><h3>{t('Riwayat tindakan owner','Owner action history')}</h3>{auditRows.length ? <div className="deletion-group-list">{auditRows.map((item,index)=><article key={`${item.post_id}-${item.created}-${index}`}><div><b>{item.action === 'edit' ? t('Edit kiriman','Edit post') : t('Hapus kiriman','Delete post')} · {item.post_id}</b><small>{item.created} · {item.outcome}</small><p>{item.reason}</p></div></article>)}</div> : <p>{t('Belum ada tindakan owner terhadap kiriman pengguna lain.','No owner actions on other users’ posts yet.')}</p>}</section>}
      {loading && <p className="deletion-manager-state">{t('Memuat data…', 'Loading…')}</p>}
      {error && <p className="deletion-manager-error" role="alert">{error}</p>}
      {!loading && GROUPS.map(([key, label, entity]) => <section className="deletion-group" key={key}><h3>{label} <span>{(overview[key] || []).length}</span></h3>{(overview[key] || []).length === 0 ? <p>{t('Tidak ada item.', 'No items.')}</p> : <div className="deletion-group-list">{overview[key].map(item => {
        const self = key === 'users' && item.id === data.account?.id;
        return <article key={item.id}><span className="deletion-item-icon">{key === 'users' ? <UserRound size={16}/> : key === 'institutions' ? <Building2 size={16}/> : <FileText size={16}/>}</span><div><b>{labelFor(key, item)}</b><small>{item.username ? `@${item.username}` : item.status || item.created || item.id}</small></div><button type="button" className="btn danger" disabled={self || busy} title={self ? t('Gunakan pengaturan profil untuk akun Anda', 'Use profile settings for your own account') : undefined} onClick={()=>choose(key === 'users' ? 'user' : 'content', entity, item)}><Trash2 size={14}/>{self ? t('Akun Anda', 'Your account') : t('Hapus', 'Delete')}</button></article>;
      })}</div>}</section>)}
    </div>}
    {target && <div className="deletion-backdrop" onMouseDown={event=>event.target===event.currentTarget&&!busy&&setTarget(null)}><section className="deletion-dialog" role="dialog" aria-modal="true" aria-labelledby="owner-delete-title"><header><span><Trash2 size={21}/></span><div><small>PERMANEN · SATU ITEM</small><h2 id="owner-delete-title">{target.kind === 'user' ? t('Hapus akun pengguna', 'Delete user account') : t('Hapus konten', 'Delete content')}</h2></div></header><div className="deletion-dialog-body"><p><b>{labelFor(target.kind === 'user' ? 'users' : target.entity, target.item)}</b></p><p>{target.kind === 'user' ? t('Akun, sesi, dan konten milik pengguna ini akan dihapus. Lembaga terkait harus dihapus secara terpisah terlebih dahulu.', 'This user’s account, sessions, and content will be deleted. Related institutions must be deleted separately first.') : t('Hanya item yang dipilih beserta dependensinya akan dihapus permanen.', 'Only the selected item and its dependencies will be permanently deleted.')}</p><form onSubmit={confirm}><label htmlFor="owner-delete-confirmation">{t('Ketik konfirmasi berikut:','Type the following confirmation:')}</label><code>{expected}</code><input id="owner-delete-confirmation" value={confirmation} onChange={event=>setConfirmation(event.target.value)} autoComplete="off" autoFocus required disabled={busy}/>{error && <p className="deletion-manager-error" role="alert">{error}</p>}<div className="deletion-dialog-actions"><button type="button" className="btn secondary" onClick={()=>setTarget(null)} disabled={busy}>{t('Batal','Cancel')}</button><button type="submit" className="btn danger" disabled={busy||confirmation!==expected}>{busy?t('Menghapus…','Deleting…'):t('Hapus permanen','Delete permanently')}</button></div></form></div></section></div>}
  </section>;
}
