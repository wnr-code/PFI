import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { usePFI } from '../state.jsx';

export default function GroupManager() {
  const { data, t, refresh, tell, open } = usePFI();
  const [groups, setGroups] = useState([]);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [target, setTarget] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const load = useCallback(async () => {
    try { const rows = await api('/api/groups'); setGroups(Array.isArray(rows) ? rows : []); setError(''); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load, data.account?.id]);
  useEffect(() => {
    let cancelled = false;
    setDetail(null); setTarget('');
    if (selected && data.groups?.includes(selected)) api(`/api/groups/${encodeURIComponent(selected)}/members`)
      .then((value) => { if (!cancelled) setDetail(value); })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [selected, (data.groups || []).join(',')]);
  const act = async (task) => {
    setBusy(true); setError('');
    try {
      const result = await task();
      // A cancelled confirmation is not a mutation and must not trigger a
      // refresh. Otherwise return the original result to the event caller.
      if (result === false) return false;
      await refresh(); await load();
      return result;
    } catch (e) { setError(e?.message || t('Tindakan kelompok gagal.', 'The group action failed.')); return undefined; }
    finally { setBusy(false); }
  };
  const join = (group) => {
    if (!data.account) { open('auth'); return Promise.resolve(false); }
    return act(async () => {
      const joined = data.groups?.includes(group.id);
      if (joined && !window.confirm(t('Keluar dari kelompok ini?', 'Leave this group?'))) return false;
      const result = await api(`/api/groups/${encodeURIComponent(group.id)}`, 'POST', { join: !joined });
      setSelected(joined ? '' : group.id);
      return result;
    });
  };
  const appoint = () => act(async () => {
    await api(`/api/groups/${encodeURIComponent(selected)}/coordinator`, 'POST', {});
    setDetail((current) => current && { ...current, coordinator: data.account.id });
    tell(t('Anda menjadi koordinator.', 'You are now coordinator.'));
  });
  const transfer = () => act(async () => {
    if (!target || !window.confirm(t('Alihkan peran koordinator kepada anggota ini?', 'Transfer the coordinator role to this member?'))) return;
    await api(`/api/groups/${encodeURIComponent(selected)}/coordinator`, 'PUT', { userId: target });
    setDetail((current) => current && { ...current, coordinator: target });
    setTarget(''); tell(t('Koordinator berhasil dialihkan.', 'Coordinator transferred.'));
  });
  const create = (e) => { e.preventDefault(); return act(async () => {
    const result = await api('/api/groups', 'POST', { name, description });
    setName(''); setDescription(''); setSelected(result.id);
    return result;
  }); };
  return <section className="card group-manager" aria-label={t('Kelompok pengamat', 'Observer groups')}>
    <h2>{t('Kelompok pengamat', 'Observer groups')}</h2>
    <p>{t('Bergabung untuk melihat anggota dan agenda kelompok.', 'Join to see members and group events.')}</p>
    {['admin', 'owner'].includes(data.account?.role) && <form onSubmit={create} className="group-form"><label>{t('Nama kelompok', 'Group name')}<input value={name} minLength={3} maxLength={80} required onChange={e => setName(e.target.value)}/></label><label>{t('Deskripsi', 'Description')}<input value={description} maxLength={500} onChange={e => setDescription(e.target.value)}/></label><button className="btn secondary" disabled={busy}>{t('Buat kelompok', 'Create group')}</button></form>}
    {error && <p role="alert">{error}</p>}
    {groups.length === 0 ? <p>{t('Belum ada kelompok.', 'No groups yet.')}</p> : <div className="group-list">{groups.map((group) => <div className="group-row" key={group.id}><div><strong>{group.name}</strong><small>{group.description || group.desc}</small><small>{group.members} {t('anggota','members')}</small></div><div className="group-actions">{data.groups?.includes(group.id) && <button type="button" className="btn secondary" onClick={() => setSelected(selected === group.id ? '' : group.id)}>{t('Anggota','Members')}</button>}<button type="button" className="btn secondary" disabled={busy} onClick={() => join(group)}>{data.groups?.includes(group.id) ? t('Keluar','Leave') : t('Bergabung','Join')}</button></div></div>)}</div>}
    {selected && detail && <div className="group-detail"><h3>{detail.name}</h3><ul>{detail.members.map((member) => <li key={member.id}>{member.name}{detail.coordinator === member.id && ` · ${t('Koordinator','Coordinator')}`}</li>)}</ul>
      {!detail.coordinator && <button type="button" className="btn secondary" disabled={busy} onClick={appoint}>{t('Jadi koordinator','Become coordinator')}</button>}
      {detail.coordinator === data.account?.id && detail.members.some((member) => member.id !== data.account.id) && <div className="group-actions"><label>{t('Alihkan koordinator','Transfer coordinator')}<select value={target} onChange={e=>setTarget(e.target.value)}><option value="">{t('Pilih anggota','Select member')}</option>{detail.members.filter((member)=>member.id!==data.account.id).map((member)=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label><button type="button" className="btn secondary" disabled={busy || !target} onClick={transfer}>{t('Alihkan','Transfer')}</button></div>}
    </div>}
  </section>;
}
