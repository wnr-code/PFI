import React, {useMemo, useState} from 'react';
import {CalendarClock, ChevronRight, RotateCcw} from 'lucide-react';
import {clock, dateFmt, isoDay, lunar, phaseNames, zlabel} from '../lib/astro.js';
import {moonSimulationInstant} from '../lib/moonPhaseVisual.js';
import {MoonDisc} from './MoonDisc.jsx';

export function MoonPhaseExplorer({now, liveMoon, loc, lang, t}) {
 const [mode,setMode]=useState('live');
 const [day,setDay]=useState(()=>isoDay(now,loc));
 const [time,setTime]=useState(()=>clock(now,loc));
 const instant=useMemo(()=>mode==='live'?now:moonSimulationInstant(day,time,Number(loc.offset)),[mode,now,day,time,loc.offset]);
 const moon=useMemo(()=>{
  if(mode==='live')return liveMoon;
  if(!instant)return null;
  try{return lunar(instant);}catch{return null;}
 },[mode,instant,liveMoon]);
 const switchMode=next=>{
  if(next==='simulation' && mode==='live'){const current=new Date();setDay(isoDay(current,loc));setTime(clock(current,loc));}
  setMode(next);
 };
 const title=moon?phaseNames[moon.phase][lang==='en'?1:0]:null;
 const state=mode==='live'?t('Waktu nyata','Real time'):t('Simulasi','Simulation');
 return <section className="moon-explorer" aria-labelledby="moon-explorer-title">
  <header className="moon-explorer-head"><div><span className="moon-explorer-kicker"><span/> {t('JENDELA LANGIT','SKY WINDOW')}</span><h2 id="moon-explorer-title">{t('Jelajahi fase Bulan','Explore the Moon phase')}</h2><p>{t('Lihat perubahan cahaya Bulan, sekarang atau pada waktu pilihan Anda.','See the Moon’s changing illumination, now or at a time you choose.')}</p></div><span className="moon-source-badge">ASTRONOMY ENGINE</span></header>
  <div className="moon-explorer-grid"><div className="moon-explorer-stage">
   <div className="moon-stage-top"><span><i/> {state}</span><span>{t('MODEL GEOSENTRIS','GEOCENTRIC MODEL')}</span></div>
   <div className="moon-stage-art"><div className="moon-stage-orbit orbit-a"/><div className="moon-stage-orbit orbit-b"/>{moon ? <MoonDisc moon={moon} label={`${t('Ilustrasi fase bulan, iluminasi','Moon phase illustration, illumination')} ${moon.illumination.toFixed(1)}%`}/> : <div className="moon-stage-empty" aria-hidden="true">—</div>}</div>
   <div className="moon-stage-caption"><span>{t('FASE BULAN','MOON PHASE')}</span><strong>{title || '—'}</strong><p>{moon?`${moon.illumination.toFixed(1)}% ${t('permukaan tampak diterangi','of visible disc illuminated')}`:t('Masukkan tanggal dan waktu yang valid.','Enter a valid date and time.')}</p></div>
  </div>
  <div className="moon-explorer-data"><div className="moon-mode" role="group" aria-label={t('Mode data fase Bulan','Moon phase data mode')}><button type="button" aria-pressed={mode==='live'} onClick={()=>switchMode('live')}><i/> {t('Waktu nyata','Real time')}</button><button type="button" aria-pressed={mode==='simulation'} onClick={()=>switchMode('simulation')}><CalendarClock size={16}/>{t('Simulasi','Simulation')}</button></div>
   <div className="moon-mode-copy"><div><span>{mode==='live'?t('MOMEN SAAT INI','CURRENT MOMENT'):t('WAKTU PILIHAN','SELECTED MOMENT')}</span><h3>{mode==='live'?t('Langit saat ini','The sky right now'):t('Atur waktu simulasi','Set simulation time')}</h3></div>{mode==='simulation'&&<button type="button" className="moon-reset" onClick={()=>switchMode('live')}><RotateCcw size={14}/>{t('Kembali live','Back to live')}</button>}</div>
   {mode==='simulation'&&<div className="moon-sim-fields"><label>{t('Tanggal','Date')}<input type="date" min="1900-01-01" max="2100-12-31" value={day} onChange={e=>setDay(e.target.value)}/></label><label>{t('Waktu','Time')}<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>}
   {mode==='simulation'&&!moon&&<p className="moon-input-error" role="alert">{t('Periksa tanggal 1900–2100 dan waktu simulasi.','Check the simulation date (1900–2100) and time.')}</p>}
   <div className="moon-moment"><CalendarClock size={17}/><div><b>{instant&&moon?dateFmt(instant,loc,lang,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'—'}</b><span>{instant&&moon?`${clock(instant,loc)} ${zlabel(loc)} · ${loc.city}`:'—'}</span></div><ChevronRight size={16}/></div>
   <div className="moon-phase-metrics"><div><span>{t('ILUMINASI','ILLUMINATION')}</span><b>{moon?`${moon.illumination.toFixed(1)}%`:'—'}</b><small>{t('cakram tampak','visible disc')}</small></div><div><span>{t('USIA BULAN','MOON AGE')}</span><b>{moon?moon.age.toFixed(1):'—'} <em>{t('hari','days')}</em></b><small>{t('sejak ijtimak','since conjunction')}</small></div><div><span>{t('JARAK','DISTANCE')}</span><b>{moon?Math.round(moon.distance).toLocaleString(lang==='en'?'en-US':'id-ID'):'—'} <em>km</em></b><small>{t('geosentris','geocentric')}</small></div></div>
   <p className="moon-explorer-note">{mode==='live'?t('Dihitung dari jam perangkat dan diperbarui setiap menit; bukan citra teleskop langsung.','Calculated from the device clock and updated every minute; not a live telescope image.'):t('Simulasi dihitung otomatis untuk tanggal dan waktu lokal lokasi terpilih (1900–2100).','Simulation is calculated automatically for the selected site’s local date and time (1900–2100).')} {t('Ilustrasi skematis: orientasi tidak mengikuti ufuk atau posisi pengamat; bukan jaminan keterlihatan.','Schematic illustration: orientation does not follow the observer’s horizon or position; not a visibility prediction.')}</p>
  </div></div>
 </section>;
}
