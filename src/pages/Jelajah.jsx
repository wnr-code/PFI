import React from 'react';
import { go, usePFI } from '../state.jsx';
import { Calculator, CalendarDays, Orbit, Compass, BookOpen, ChevronRight } from 'lucide-react';

const tools = [
  ['hisab', 'Hisab awal bulan', 'New month calculation', 'Ijtimak, hilal, dan kriteria MABIMS', 'Conjunction, crescent, and MABIMS criteria', Calculator],
  ['kalender', 'Kalender Hijriah', 'Hijri calendar', 'Tanggal dan agenda kalender', 'Dates and calendar agenda', CalendarDays],
  ['astronomi', 'Simulasi langit', 'Sky simulation', 'Posisi dan fenomena benda langit', 'Celestial positions and phenomena', Orbit],
  ['kalkulator', 'Kalkulator lapangan', 'Field calculator', 'Arah kiblat dan perhitungan praktis', 'Qibla direction and practical calculations', Compass],
  ['kamus', 'Kamus Falaq', 'Falaq glossary', 'Istilah dan rujukan keilmuan', 'Terms and scientific references', BookOpen],
];

export default function Jelajah() {
  const { t } = usePFI();
  return <div className="page-wrap page-enter explore-page">
    <header className="explore-intro"><span>{t('ALAT & REFERENSI', 'TOOLS & REFERENCES')}</span><h1>{t('Jelajahi PFI', 'Explore PFI')}</h1><p>{t('Pilih alat sesuai kebutuhan Anda. Forum, laporan komunitas, dan lembaga berada di Komunitas.', 'Choose a tool for your task. Forums, community reports, and institutions belong in Community.')}</p></header>
    <section aria-label={t('Alat dan referensi', 'Tools and references')} className="explore-list">
      {tools.map(([id, label, en, description, descriptionEn, Icon]) => <button key={id} type="button" onClick={() => go(id)} className="explore-item"><span className="explore-icon"><Icon size={23}/></span><span><b>{t(label,en)}</b><small>{t(description,descriptionEn)}</small></span><ChevronRight size={18}/></button>)}
    </section>
  </div>;
}
