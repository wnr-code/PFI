import React from 'react';
import { useTheme } from '../theme.jsx';
import { Check, Sun, Palette, Eye } from 'lucide-react';

// Palette choices only. No example coordinates, observations or calculations are imported.
export function ThemeChoices({t}) {
  const {theme, setTheme, redVision, setRedVision} = useTheme();
  const choices = [
    {id:'monochrome', label:'Monochrome', description:t('Instrumen monokrom','Monochrome instrument'), Icon:Palette},
    {id:'solar', label:'Solar Daylight', description:t('Survei siang','Daylight survey'), Icon:Sun},
    {id:'atlas', label:'Atlas Editorial', description:t('Atlas & efemeris','Atlas & ephemeris'), Icon:Palette},
    {id:'amber', label:'Amber Phosphor', description:t('Instrumen amber','Amber instrument'), Icon:Palette},
    {id:'bento', label:'Bento Telemetry', description:t('Telemetri biru','Blue telemetry'), Icon:Palette},
  ];
  return <>
    <div className="theme-options" role="group" aria-label={t('Pilihan tema','Theme options')}>
      {choices.map(({id,label,description,Icon}) => <button key={id} type="button" className={`theme-option ${theme===id?'selected':''}`} aria-pressed={theme===id} onClick={()=>setTheme(id)}><span className="theme-option-icon"><Icon size={20} aria-hidden="true"/></span><span><b>{label}</b><small>{description}</small></span>{theme===id&&<Check size={17} className="theme-option-check" aria-hidden="true"/>}</button>)}
    </div>
    <section className="red-vision-control" aria-label={t('Mode Merah','Red mode')}>
      <div><Eye size={19} aria-hidden="true"/><span><b>{t('Mode Merah','Red mode')}</b><small>{t('Lapisan warna merah pada semua tema. Warna peta dan status ikut berubah; jangan gunakan warna saja untuk membaca informasi.','A red tint over every theme. Map and status colours also change; do not rely on colour alone.')}</small></span></div>
      <button type="button" role="switch" aria-label={t('Aktifkan Mode Merah','Enable red mode')} aria-checked={redVision} onClick={()=>setRedVision(!redVision)}><span>{redVision?t('Aktif','On'):t('Nonaktif','Off')}</span></button>
      <p>{t('Kurangi kecerahan layar secara manual. Mode ini tidak menjamin adaptasi mata terhadap gelap dan tidak mengubah hasil perhitungan.','Lower screen brightness manually. This mode does not guarantee dark adaptation and does not change calculation results.')}</p>
    </section>
  </>;
}
