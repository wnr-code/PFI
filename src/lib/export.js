import { bookMoonsetUncertain } from './bookMoonset.js';
/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import{dateFmt,clock,formatLocal,zlabel,num,HIJRI,HIJRI_EN,hisabDateContext}from'./astro.js';
import {formatDms} from './angles.js';
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
export const periodName=(p,lang)=>`${(lang==='en'?HIJRI_EN:HIJRI)[p.month-1]} ${p.year} H`;
const reportWhen=(r,d,lang='id')=>`${dateFmt(d,r.loc,lang)} · ${formatLocal(d,r.loc,lang,{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})} ${zlabel(r.loc)}`;
export function resultRows(r,lang='id'){
 const en=lang==='en';
 const dates=hisabDateContext(r.period,r.loc,r.sunset);
 const when=d=>reportWhen(r,d,lang);
 const dms=formatDms;
 const status=value=>value===true?(en?'Meets local thresholds':'Memenuhi ambang lokal'):value===false?(en?'Does not meet local thresholds':'Belum memenuhi ambang lokal'):(en?'Not evaluated or unavailable':'Tidak dievaluasi atau tidak tersedia');
 return[[en?'Target month':'Bulan Hijriah',periodName(r.period,lang)],...(dates?[[en?'Umm al-Qura reference day 1':'Tanggal 1 acuan Umm al-Qura',dates.referenceDate],[en?'Sunset selection':'Pemilihan sunset',r.observationMode==='manual-date'?(en?`User-selected local sunset date ${dates.observationDate}. Not an official month decision.`:`Tanggal sunset lokal pilihan pengguna ${dates.observationDate}. Bukan penetapan awal bulan.`):r.observationMode==='reference-eve'?(en?`Sunset on the day before reference; local date ${dates.observationDate}. Not an official month decision.`:`Sunset sehari sebelum acuan; tanggal lokal ${dates.observationDate}. Bukan penetapan awal bulan.`):(en?`First sunset after conjunction; local date ${dates.observationDate}${dates.offsetFromReferenceEveDays!==0?'; differs from reference eve':''}. Not an official month decision.`:`Sunset pertama setelah ijtimak; tanggal lokal ${dates.observationDate}${dates.offsetFromReferenceEveDays!==0?'; berbeda dari hari sebelum acuan':''}. Bukan penetapan awal bulan.`)]]:[]),[en?'Observation site':'Lokasi pengamatan',r.loc.city+', '+r.loc.region],[en?'Coordinates':'Koordinat',`${r.loc.lat}°, ${r.loc.lon}° · ${r.loc.elev} m`],[en?'Method':'Metode',r.models?'Modern + Ad-Durrul Aniq':(r.method==='mabims'?'MABIMS 2021':en?'Lunar geometry':'Geometri hilal')],[en?'Conjunction':'Waktu ijtimak',when(r.conj)],...(r.models?.adDurrul?.ijtima?[[en?'Book-table conjunction':'Ijtimak tabel kitab',when(r.models.adDurrul.ijtima.utc)]]:[]),[en?'Local sunset':'Matahari terbenam',when(r.sunset)],[en?'Modern lunar altitude':'Tinggi Bulan modern',dms(r.moon.alt)],...(r.models?[[en?'Ad-Durrul Aniq altitude':'Tinggi Ad-Durrul Aniq',dms(r.models.adDurrul.topocentricAltitude)],[en?'Geocentric altitude (book)':'Tinggi geosentris (kitab)',dms(r.models.adDurrul.geocentricAltitude)]]:[]),[en?'Geocentric elongation':'Elongasi geosentris',dms(r.elongation)],...(r.models?[[en?'Modern local threshold result':'Hasil ambang lokal modern',status(r.models.modern?.meets)],[en?'Book hybrid local threshold result':'Hasil ambang lokal hibrida kitab',status(r.models.adDurrul?.meets)],[en?'Local threshold definitions':'Definisi ambang lokal',en?'Altitude ≥ 3° and geocentric elongation ≥ 6.4°. Modern: refracted topocentric lunar centre; book hybrid: corrected hc′. Not an official determination.':'Tinggi ≥ 3° dan elongasi geosentris ≥ 6,4°. Modern: pusat Bulan toposentris dengan refraksi; hibrida kitab: hc′ terkoreksi. Bukan penetapan resmi.']]:[]),[en?'Sunset − conjunction':'Sunset − ijtimak',num(r.age,lang,2)+(en?' hours':' jam')],...(r.age<=0?[[en?'New-crescent thresholds':'Ambang hilal baru',en?'Not evaluated: sunset is before or at conjunction.':'Tidak dievaluasi: sunset sebelum atau tepat saat ijtimak.']]:[]),[en?'Lunar azimuth':'Azimut Bulan',dms(r.moon.az)],[en?'Solar azimuth':'Azimut Matahari',dms(r.sun.az)],[en?'Ephemeris engine':'Mesin ephemeris','Astronomy Engine 2.1.19'],...(r.audit?[[en?'Book reference':'Rujukan kitab',r.audit.kitabReference],[en?'Book-model status':'Status model kitab',r.audit.kitabModelStatus==='hybrid-corrections'?(en?'Hybrid corrections; not a full original-table implementation':'Koreksi hibrida; bukan implementasi penuh tabel asli'):r.audit.kitabModelStatus],[en?'Verified book scope':'Cakupan kitab terverifikasi',r.audit.verifiedKitabScope],[en?'Pending book scope':'Cakupan kitab tertunda',r.audit.pendingKitabScope],[en?'Location source':'Sumber lokasi',r.audit.locationSource+(r.audit.locationAccuracy?` ±${Math.round(r.audit.locationAccuracy)} m`:'')]]:[])];
}
export function reportSections(r,lang='id'){
 const en=lang==='en',rows=resultRows(r,lang),lookup=Object.fromEntries(rows),pick=labels=>labels.map(label=>[label,lookup[label]]).filter(([,value])=>value!==undefined);
 const summaryLabels=en?['Target month','Umm al-Qura reference day 1','Sunset selection','Observation site','Coordinates','Method','Conjunction','Book-table conjunction','Local sunset','Sunset − conjunction','New-crescent thresholds','Modern local threshold result','Book hybrid local threshold result']:['Bulan Hijriah','Tanggal 1 acuan Umm al-Qura','Pemilihan sunset','Lokasi pengamatan','Koordinat','Metode','Waktu ijtimak','Ijtimak tabel kitab','Matahari terbenam','Sunset − ijtimak','Ambang hilal baru','Hasil ambang lokal modern','Hasil ambang lokal hibrida kitab'];
 const modernLabels=en?['Modern lunar altitude','Geocentric elongation','Lunar azimuth','Solar azimuth']:['Tinggi Bulan modern','Elongasi geosentris','Azimut Bulan','Azimut Matahari'];
 const sections=[{title:en?'Calculation summary':'Ringkasan perhitungan',rows:pick(summaryLabels)},{title:en?'Modern astronomy':'Astronomi modern',rows:pick(modernLabels)}];
 if(r.models?.adDurrul){const k=r.models.adDurrul,dms=formatDms;sections.push({title:en?'Ad-Durrul Aniq corrections':'Koreksi Ad-Durrul Aniq',rows:[...(k.ijtima?[[en?'Book conjunction UTC (ΔT from Astronomy Engine)':'Ijtimak kitab UTC (ΔT Astronomy Engine)',k.ijtima.utc],[en?'Corrected alamah (ET)':'Alamah muaddalah (ET)',k.ijtima.adjusted.toFixed(4)],...k.ijtima.corrections.map((value,index)=>[`T${index+1} (${k.ijtima.arguments[index].toFixed(4)}°)`,`${value.toFixed(4)} ${en?'days':'hari'}`])]:[]),[en?'Earth–Moon distance (r)':'Jarak Bumi–Bulan (r)',`${Math.round(k.moon.dist).toLocaleString(en?'en-GB':'id-ID')} km`],[en?'Geocentric altitude (hc)':'Tinggi geosentris (hc)',dms(k.geocentricAltitude)],[en?'Solar altitude (hm)':'Tinggi Matahari (hm)',dms(k.sun.alt)],[en?'Lunar azimuth (azc)':'Azimut Bulan (azc)',dms(k.moon.az)],[en?'Solar azimuth (azm)':'Azimut Matahari (azm)',dms(k.sun.az)],[en?'Horizontal parallax (HP)':'Paralaks horizontal (HP)',dms(k.horizontalParallax)],[en?'Lunar parallax (P)':'Paralaks Bulan (P)',dms(k.parallax)],[en?'After parallax (hc−P)':'Setelah paralaks (hc−P)',dms(k.parallaxCorrectedAltitude)],[en?'Further-correction rule':'Aturan koreksi lanjutan',k.secondaryCorrectionsApplied?(en?'Applied because hc−P is positive':'Diterapkan karena hc−P positif'):(en?'Not applied because hc−P is negative':'Tidak diterapkan karena hc−P negatif')],[en?'Refraction':'Refraksi',k.refraction===null?(en?'Not calculated (hc ≤ −4.3°; application cutoff); not applied':'Tidak dihitung (hc ≤ −4,3°; batas aplikasi); tidak diterapkan'):dms(k.refraction)],[en?'Horizon dip':'Kerendahan ufuk',dms(k.dip)],[en?'Lunar semidiameter':'Semidiameter Bulan',dms(k.semiDiameter)],[en?'Corrected altitude':'Tinggi terkoreksi',dms(k.topocentricAltitude)],[en?'Geocentric elongation':'Elongasi geosentris',dms(k.elongation)],[en?'Book-formula Elo′ (hybrid)':'Elo′ rumus kitab (hibrida)',dms(k.topocentricElongation)],[en?'Azimuth difference (z)':'Beda azimut (z)',dms(k.azimuthDifference)],[en?'Azimuth convention':'Konvensi azimut',k.azimuthConvention==='book-raw-v1'?(en?'Book z = azimuth Moon − azimuth Sun; no normalization':'z kitab = azimut Bulan − azimut Matahari; tanpa normalisasi'):(en?'Stored result; convention not recorded':'Hasil tersimpan; konvensi tidak tercatat')],...(k.azimuthConvention==='book-raw-v1'&&k.azimuthComparison?.crossesSeam?[[en?'Shortest azimuth difference (diagnostic)':'Beda azimut terpendek (diagnostik)',dms(k.azimuthComparison.shortest)]]:[]),[en?'Crescent position':'Posisi hilal',k.azimuthConvention!=='book-raw-v1'?(en?'Stored result; see recorded convention':'Hasil tersimpan; lihat konvensi yang tercatat'):k.azimuthComparison?.shortest===null?(en?'180° boundary; direction is not unique':'Batas 180°; arah tidak tunggal'):k.azimuthComparison?.crossesSeam?(en?'Across 0°; physical direction not inferred from book z sign':'Melintasi 0°; arah fisik tidak disimpulkan dari tanda z kitab'):k.position==='south'?(en?'South according to book z sign':'Selatan menurut tanda z kitab'):k.position==='north'?(en?'North according to book z sign':'Utara menurut tanda z kitab'):(en?'Zero difference; book direction unspecified':'Selisih nol; arah tidak ditentukan kitab')],[en?'Altitude difference (Y)':'Beda tinggi (Y)',dms(k.altitudeDifference)],[en?'Angular distance (C)':'Jarak sudut (C)',dms(k.angularDistance)],[en?'Crescent duration':'Muktsul hilal',k.muktsulApplicable?`${Math.floor(Math.round(k.muktsulMinutes*60)/60)}:${String(Math.round(k.muktsulMinutes*60)%60).padStart(2,'0')}`:(k.muktsulReason==='before-conjunction'?(en?'Not calculated before conjunction':'Tidak dihitung sebelum ijtimak'):(en?'Not calculated (hc is not positive)':'Tidak dihitung (hc tidak positif)'))],...(bookMoonsetUncertain(k)?[[en?'Duration interpretation':'Keterangan muktsul',en?'Arithmetic hc × 4 min only; hc′ is not positive. Moonset not inferred (application safeguard).':'Hanya aritmetika hc × 4 menit; hc′ tidak positif. Bulan terbenam tidak disimpulkan (pengaman aplikasi).']]:[]),[en?'Estimated moonset':'Perkiraan Bulan terbenam',!bookMoonsetUncertain(k)&&k.estimatedMoonset?reportWhen(r,k.estimatedMoonset,lang):'—'],[en?'Crescent illumination (hybrid ephemeris)':'Nurul Hilal (ephemeris hibrida)',`${k.illumination.toFixed(3)}%`]]});}
 const auditLabels=en?['Local threshold definitions','Ephemeris engine','Book reference','Book-model status','Verified book scope','Pending book scope','Location source']:['Definisi ambang lokal','Mesin ephemeris','Rujukan kitab','Status model kitab','Cakupan kitab terverifikasi','Cakupan kitab tertunda','Sumber lokasi'];sections.push({title:en?'Sources and audit trace':'Sumber dan jejak audit',rows:pick(auditLabels)});return sections;
}
// Wrap by measured canvas width, including long unbroken words. Height is
// derived from the wrapped lines so audit notes and warnings are not clipped.
export function wrapCanvasText(context, text, width) {
 const lines=[];
 for(const paragraph of String(text ?? '').split('\n')) {
  let line='';
  for(const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
   const candidate=line ? `${line} ${word}` : word;
   if(context.measureText(candidate).width<=width) { line=candidate; continue; }
   if(line) {lines.push(line);line='';}
   for(const char of word) {
    if(line && context.measureText(line+char).width>width){lines.push(line);line='';}
    line+=char;
   }
  }
  lines.push(line);
 }
 return lines;
}
export async function exportReport(r,lang='id',format='pdf',options={}){if(!options.publisher?.id)throw new Error(lang==='id'?'Masuk ke akun PFI untuk menerbitkan dan mengunduh laporan.':'Sign in to your PFI account to publish and download a report.');const rows=resultRows(r,lang),sections=reportSections(r,lang),layout=['single','two-column','auto'].includes(options.layout)?options.layout:'auto',publisher=options.publisher||null,title=lang==='id'?'Laporan Hisab Awal Bulan':'Lunar Month Calculation',file=`PFI-Hisab-${r.period.year}-${r.period.month}-${r.loc.city}`,note=lang==='id'?'Prediksi astronomis, bukan penetapan resmi awal bulan.':'Astronomical prediction, not an official month declaration.';if(format==='png'){
 const can=document.createElement('canvas');can.width=1250;
 const c=can.getContext('2d');
 const wrapped=rows.map(([label,value])=>{
  c.font='22px Arial';const labels=wrapCanvasText(c,label,360);
  c.font='bold 22px Arial';const values=wrapCanvasText(c,value,750);
  return {labels,values,height:Math.max(57,Math.max(labels.length,values.length)*28+22)};
 });
 const rowHeight=wrapped.reduce((sum,row)=>sum+row.height,0);
 can.height=Math.max(1060,250+rowHeight+90);
 c.fillStyle='#f6f7f8';c.fillRect(0,0,can.width,can.height);
 c.fillStyle='#101d36';c.fillRect(0,0,1250,180);
 c.fillStyle='#d6ae62';c.font='bold 18px Arial';c.fillText('PLATFORM FALAK INDONESIA',54,58);
 c.fillStyle='#ffffff';c.font='bold 39px Arial';c.fillText(title,54,121);
 let y=240;
 for(const row of wrapped){
  c.fillStyle='#747f8e';c.font='22px Arial';row.labels.forEach((text,index)=>c.fillText(text,54,y+index*28));
  c.fillStyle='#16273e';c.font='bold 22px Arial';row.values.forEach((text,index)=>c.fillText(text,445,y+index*28));
  c.fillStyle='#dce1e8';c.fillRect(54,y+row.height-14,1140,1);y+=row.height;
 }
 c.font='20px Arial';c.fillStyle='#726040';c.fillText(note,54,y+24);
 return new Promise((resolve,reject)=>can.toBlob(blob=>{if(!blob){reject(new Error('Gagal membuat gambar laporan.'));return;}download(blob,file+'.png');resolve();},'image/png'));
 }
 const{jsPDF}=await import('jspdf');const pdf=new jsPDF();
 const logoBytes=await fetch('/images/pfi-brand.png').then(async response=>response.ok?new Uint8Array(await response.arrayBuffer()):null).catch(()=>null);
 const header=()=>{pdf.setFillColor(5,22,43);pdf.rect(0,0,210,49,'F');pdf.setFillColor(8,58,91);pdf.rect(0,43,210,6,'F');pdf.setFillColor(205,157,53);pdf.rect(0,43,210,1.2,'F');if(logoBytes)pdf.addImage(logoBytes,'PNG',14,6,36,36,undefined,'FAST');pdf.setTextColor(226,184,79);pdf.setFontSize(8);pdf.setFont('helvetica','bold');pdf.text('PLATFORM FALAK INDONESIA',logoBytes?58:18,14);pdf.setTextColor(139,175,205);pdf.setFontSize(7);pdf.setFont('helvetica','normal');pdf.text(lang==='id'?'PRESISI DALAM HISAB, HARMONI DALAM UKHUWAH':'PRECISION IN HISAB, HARMONY IN UKHUWAH',logoBytes?58:18,20);pdf.setTextColor(255);pdf.setFontSize(20);pdf.setFont('helvetica','bold');pdf.text(title,logoBytes?58:18,34);pdf.setFont('helvetica','normal');};
 header();let y=61;
 const sectionHeader=(section,x,width,atY,continued=false)=>{pdf.setFillColor(235,241,246);pdf.roundedRect(x,atY-4.5,width,8,1.5,1.5,'F');pdf.setTextColor(30,70,101);pdf.setFontSize(7.5);pdf.setFont('helvetica','bold');pdf.text(`${section.title.toUpperCase()}${continued?` (${lang==='id'?'LANJUTAN':'CONTINUED'})`:''}`,x+3,atY+.8);pdf.setFont('helvetica','normal');};
 // Compact layouts flow through columns/pages instead of forcing all rows
 // onto a single page, where long source notes could overlap the footer.
 if(layout==='two-column'||layout==='single'){
  const two=layout==='two-column',width=two?84:174,labelWidth=two?32:58,valueWidth=width-labelWidth-2;
  let column=0,maxY=61;y=61;
  const advance=()=>{maxY=Math.max(maxY,y);if(two&&column===0){column=1;y=61;}else{pdf.addPage();header();column=0;y=61;maxY=61;}};
  const x=()=>two?(column===0?18:108):18;
  for(const section of sections){
   if(y+18>252)advance();
   sectionHeader(section,x(),width,y);y+=8;
   for(const [a,b] of section.rows){
    pdf.setFontSize(two?6.8:7.3);
    const labels=pdf.splitTextToSize(String(a),labelWidth-2);
    const values=pdf.splitTextToSize(String(b).replaceAll('·',' | '),valueWidth);
    const rowHeight=Math.max(5.4,Math.max(labels.length,values.length)*3+1.5);
    if(y+rowHeight>252){advance();sectionHeader(section,x(),width,y,true);y+=8;}
    pdf.setTextColor(95,105,121);pdf.text(labels,x(),y);
    pdf.setTextColor(24,38,61);pdf.text(values,x()+labelWidth+2,y);
    pdf.setDrawColor(228,232,237);pdf.line(x(),y+rowHeight-2,x()+width,y+rowHeight-2);y+=rowHeight;
   }
   y+=4;
  }
  y=Math.max(y,maxY);
 }else{
  for(const section of sections){if(y+18>252){pdf.addPage();header();y=61;}sectionHeader(section,18,174,y);y+=13;for(const[a,b]of section.rows){pdf.setFontSize(9.5);const labelLines=pdf.splitTextToSize(String(a),58),valueLines=pdf.splitTextToSize(String(b).replaceAll('·',' | '),110),rowHeight=Math.max(9.3,Math.max(labelLines.length,valueLines.length)*4.3+3.5);if(y+rowHeight>252){pdf.addPage();header();y=61;sectionHeader(section,18,174,y,true);y+=13;}pdf.setTextColor(95,105,121);pdf.text(labelLines,18,y);pdf.setTextColor(24,38,61);pdf.text(valueLines,79,y);pdf.setDrawColor(223,228,235);pdf.line(18,y+rowHeight-3.5,192,y+rowHeight-3.5);y+=rowHeight;}y+=4;}
 }

 const notes=lang==='id'?'Koordinat katalog atau pengguna (datum tidak selalu terverifikasi); tinggi Bulan toposentris; elongasi geosentris. PFI hanya menyediakan perangkat lunak perhitungan dan tidak menerbitkan atau mengesahkan data ini. Penerbit yang tercantum bertanggung jawab memeriksa ketepatan data sebelum menggunakan atau menyebarkannya. Hasil ini bukan penetapan resmi awal bulan.':'Catalogue or user coordinates (datum not always verified); topocentric lunar altitude; geocentric elongation. PFI provides calculation software only and does not publish or endorse this data. The named publisher is responsible for reviewing its accuracy before use or distribution. This is not an official month decision.';
 pdf.setFontSize(layout==='auto'?8.5:6.5);const noteLines=pdf.splitTextToSize(notes,174),noteHeight=noteLines.length*(layout==='auto'?3.8:3);if(y+noteHeight>255){pdf.addPage();header();y=61;}pdf.setTextColor(75,89,108);pdf.text(noteLines,18,y+2);
 const issuedAt=options.issuedAt?new Date(options.issuedAt):new Date(),dateLocale=lang==='en'?'en-GB':'id-ID',issuedText=Number.isFinite(issuedAt.getTime())?issuedAt.toLocaleDateString(dateLocale,{day:'numeric',month:'long',year:'numeric'}):'—';
 const verified=publisher?.verification==='verified',publisherName=publisher?.name||(lang==='id'?'Pengguna tidak masuk':'Signed-out user'),organization=publisher?.org||'—',verificationText=verified?(lang==='id'?'Terverifikasi PFI':'PFI verified'):(lang==='id'?'Belum terverifikasi':'Not verified'),profileUrl=publisher?.id?'https://pfi.cgs.my.id/profil':'https://pfi.cgs.my.id/';
 const totalPages=pdf.getNumberOfPages();for(let page=1;page<=totalPages;page++){pdf.setPage(page);pdf.setDrawColor(205,157,53);pdf.setLineWidth(.35);pdf.line(18,267,192,267);pdf.setTextColor(95,105,121);pdf.setFontSize(6.5);pdf.text(lang==='id'?'DITERBITKAN OLEH':'PUBLISHED BY',18,272);pdf.setTextColor(24,38,61);pdf.setFontSize(7.5);pdf.setFont('helvetica','bold');pdf.text(`${publisherName} | ${organization}`,18,276);pdf.setFont('helvetica','normal');pdf.setTextColor(verified?35:156,verified?132:99,verified?92:72);pdf.setFontSize(6.5);pdf.text(verificationText,18,280);pdf.setTextColor(41,122,166);pdf.text(profileUrl,18,284);pdf.setTextColor(95,105,121);pdf.text(lang==='id'?'TANGGAL PENERBITAN':'PUBLICATION DATE',132,272);pdf.setTextColor(24,38,61);pdf.setFontSize(7.5);pdf.setFont('helvetica','bold');pdf.text(issuedText,132,276);pdf.setFont('helvetica','normal');pdf.setTextColor(120);pdf.setFontSize(6.2);pdf.text(`ID: ${r.id}`,132,281);pdf.text(`${lang==='id'?'Halaman':'Page'} ${page}/${totalPages}`,132,285);}pdf.save(file+'.pdf');}
export function exportEvent(e){const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),esc=s=>s.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');download(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PFI//Falaq Calendar//ID','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${e.id}@pfi.local`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(e.date)}`,`DTEND:${stamp(+new Date(e.date)+1800000)}`,`SUMMARY:${esc(e.title)}`,`LOCATION:${esc(e.loc.city)}`,`DESCRIPTION:${esc(e.desc)}`,'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:Agenda PFI','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')],{type:'text/calendar;charset=utf-8'}),'PFI-Agenda.ics');}
