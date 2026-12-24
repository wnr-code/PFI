/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import { ijtimaAdDurrul } from './adDurrul.js';
import { rangkaianHilalKitab } from './adDurrulChain.js';
import { deltaTAdDurrul } from './adDurrulDeltaT.js';
import { bookAzimuthDifference } from './angles.js';
import { Observer, Equator, EquatorFromVector, GeoVector, Horizon, MoonPhase, RotateVector, Rotation_EQJ_EQD, SearchMoonPhase, Illumination, AngleFromSun, SearchRiseSet, SearchAltitude, SearchHourAngle, InverseRefraction, SearchLunarEclipse, SearchGlobalSolarEclipse, SearchLocalSolarEclipse, KM_PER_AU } from 'astronomy-engine';
export const DAY=86400000;
export const SITES=[
 {id:'tasik',city:'Tasikmalaya',region:'Jawa Barat',site:'Bukit Panyangrayan',lat:-7.407,lon:108.142,elev:698,offset:7},
 {id:'lembang',city:'Lembang',region:'Jawa Barat',site:'Dataran Tinggi Lembang',lat:-6.825,lon:107.616,elev:1310,offset:7},
 {id:'sukabumi',city:'Sukabumi',region:'Jawa Barat',site:'Pantai Palabuhanratu',lat:-6.986,lon:106.543,elev:12,offset:7},
 {id:'aceh',city:'Lhoknga',region:'Aceh',site:'Pantai Lhoknga',lat:5.477,lon:95.231,elev:10,offset:7},
 {id:'yogya',city:'Yogyakarta',region:'DI Yogyakarta',site:'Pantai Parangkusumo',lat:-8.024,lon:110.325,elev:8,offset:7},
 {id:'surabaya',city:'Surabaya',region:'Jawa Timur',site:'Pesisir Kenjeran',lat:-7.238,lon:112.795,elev:5,offset:7},
 {id:'mataram',city:'Mataram',region:'Nusa Tenggara Barat',site:'Pantai Ampenan',lat:-8.57,lon:116.071,elev:10,offset:8},
 {id:'makassar',city:'Makassar',region:'Sulawesi Selatan',site:'Pantai Losari',lat:-5.144,lon:119.407,elev:8,offset:8},
 {id:'biak',city:'Biak',region:'Papua',site:'Pesisir Biak',lat:-1.189,lon:136.081,elev:10,offset:9},
 // Source-reported observation sites: coordinates are not a survey or a current event schedule.
 {id:'bmkg-bali',city:'Badung · BMKG Wilayah III',region:'Bali',site:'Rooftop BBMKG Wilayah III',lat:-(8+44/60+19/3600),lon:115+10/60+43/3600,elev:54,offset:8,sourceName:'BMKG · laporan pengamatan 2021',sourceUrl:'https://bbmkg3.bmkg.go.id/bbmkg3_pdf_files/08102021125136.pdf',sourceNote:'Elevasi sekitar 54 m; dilaporkan untuk pengamatan 2021.'},
 {id:'pekalongan-ppnp',city:'Kota Pekalongan · PPNP',region:'Jawa Tengah',site:'Sea World Mini, PPNP Pekalongan',lat:-(6+51/60+32.86/3600),lon:109+41/60+32.47/3600,elev:6,offset:7,sourceName:'Kemenag Kota Pekalongan · laporan 2023',sourceUrl:'https://kotapekalongan.kemenag.go.id/penerangan-agama-islam-zakat-dan-wakaf/kakankemenag-awal-1-ramadhan-ikuti-keputusan-resmi-pemerintah-melalui-sidang-itsbat-yang-dilakukan-menteri-agama/',sourceNote:'Koordinat dan elevasi dilaporkan pada 2023.'},
 {id:'bandung-albiruni',city:'Kota Bandung · Albiruni',region:'Jawa Barat',site:'Observatorium Albiruni Unisba',lat:-(6+54/60+12/3600),lon:107+36/60+32/3600,elev:750,offset:7,sourceName:'Pikiran Rakyat · laporan 2026',sourceUrl:'https://www.pikiran-rakyat.com/news/amp/pr-0110015284/fakultas-syariah-unisba-selenggarakan-pemantauan-hilal-ramadan-di-observatorium-albiruni-unisba',sourceNote:'Data laporan Februari 2026; laporan lain berbeda. Verifikasi koordinat dan elevasi dengan pengelola.',sourceNoteEn:'February 2026 report; another report differs. Verify coordinates and elevation with the operator.',alternateSourceUrl:'https://media-kampus.com/fakultas-syariah-unisba-gelar-rukyat-hilal-awal-zulhijah-1447-h-di-observatorium-albiruni/'},
 {id:'pob-cibeas',city:'Kab. Sukabumi · POB Cibeas',region:'Jawa Barat',site:'POB Cibeas, Simpenan',lat:-(7+4/60+26.2/3600),lon:106+31/60+52.7/3600,elev:137,offset:7,sourceName:'Qubaca · data hisab 2024',sourceUrl:'https://www.qubaca.id/keislaman/1103720361/ini-penjelasan-awal-bulan-rajab-jatuh-di-hari-sabtu-13-januari-2024',sourceNote:'Elevasi 137 m dari laporan 2024; titik dan elevasi perlu diverifikasi.',sourceNoteEn:'Elevation 137 m is from a 2024 report; verify the site and elevation.'},
 {id:'cirebon-baro-gebang',city:'Kab. Cirebon · Pantai Baro Gebang',region:'Jawa Barat',site:'Pantai Baro, Gebang Mekar',lat:-(6+48/60+22.58/3600),lon:108+43/60+50.96/3600,elev:2,offset:7,sourceName:'Samsudin · penelitian UIN Siber Syekh Nurjati 2023',sourceUrl:'https://repository.syekhnurjati.ac.id/11725/',sourceNote:'Data BHR Kabupaten Cirebon yang dilaporkan pada 2023; verifikasi titik alat dan elevasi sebelum pengamatan.',sourceNoteEn:'Cirebon BHR data reported in 2023; verify instrument position and elevation before observing.'},
 {id:'blitar-banjarsari',city:'Kab. Blitar · Banjarsari',region:'Jawa Timur',site:'POB Bukit Banjarsari, Wonotirto',lat:-(8+12/60+35/3600),lon:112+9/60+26.6/3600,elev:381,offset:7,sourceName:'NU Online Jatim · LFNU Blitar, 2026',sourceUrl:'https://jatim.nu.or.id/kediri-raya/bukit-banjarsari-blitar-jadi-lokasi-rukyatul-hilal-awal-ramadhan-1447-h-ini-profilnya-EGCxZ',sourceNote:'Elevasi sekitar 381 m; koordinat dan titik instrumen perlu diverifikasi dengan LFNU setempat.',sourceNoteEn:'Elevation is approximately 381 m; verify the coordinates and instrument location with local LFNU.'},
 {id:'imah-noong',city:'Kab. Bandung Barat · Imah Noong',region:'Jawa Barat',site:'Observatorium Imah Noong, Lembang',lat:-(6+49/60+56/3600),lon:107+37/60+6.5/3600,elev:1300,offset:7,sourceName:'UIN Alauddin · profil Imah Noong',sourceUrl:'https://repositori.uin-alauddin.ac.id/17960/1/KEBITARAAN%20BALAI%20CERAP%20ASTRONOMI%20ASEAN%20%283%29.pdf',sourceNote:'Elevasi 1.300 m bersifat pendekatan; koordinat profil dan titik alat perlu diverifikasi dengan pengelola.',sourceNoteEn:'Elevation of 1,300 m is approximate; verify the profile coordinates and instrument location with the operator.'},
 {id:'bosscha-itb',city:'Kab. Bandung Barat · Bosscha',region:'Jawa Barat',site:'Observatorium Bosscha, Lembang',lat:-(6+49/60+50/3600),lon:107+37/60,elev:1310,offset:7,sourceName:'Observatorium Bosscha · rilis 2026',sourceUrl:'https://bosscha.itb.ac.id/id/berita/press-release/2026-03-16-syawal-2026/',sourceNote:'Koordinat rilis pengamatan 2026; verifikasi titik alat dan elevasi sebelum digunakan.',sourceNoteEn:'Coordinates from the 2026 observation release; verify instrument position and elevation before use.'}
];
export const zone=l=>{const offset=Number(l?.offset??7),indonesia={7:'Asia/Jakarta',8:'Asia/Makassar',9:'Asia/Jayapura'}[offset];if(indonesia)return indonesia;return `Etc/GMT${offset<=0?'+':'-'}${Math.abs(offset)}`;};
export const zlabel=l=>(l?.id!=='custom'&&({7:'WIB',8:'WITA',9:'WIT'})[Number(l?.offset??7)])||`UTC${Number(l?.offset??7)>=0?'+':''}${Number(l?.offset??7)}`;
export const num=(n,lang='id',digits=1)=>Number(n).toLocaleString(lang==='en'?'en-GB':'id-ID',{maximumFractionDigits:digits,minimumFractionDigits:digits});
// Offset lokasi adalah offset tetap, bukan zona IANA dengan aturan DST historis.
export const formatLocal=(d,l=SITES[0],lang='id',opts={})=>new Intl.DateTimeFormat(lang==='en'?'en-GB':'id-ID',{...opts,timeZone:'UTC'}).format(new Date(+new Date(d)+Number(l?.offset??7)*3600000));
export const dateFmt=(d,l=SITES[0],lang='id',opts={day:'numeric',month:'long',year:'numeric'})=>formatLocal(d,l,lang,opts);
export const clock=(d,l=SITES[0])=>formatLocal(d,l,'en',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const isoDay=(d,l=SITES[0])=>new Date(+new Date(d)+l.offset*3600000).toISOString().slice(0,10);
export const localTime=(day,time,l=SITES[0])=>{const offset=Number(l.offset)||0,sign=offset<0?'-':'+';return new Date(`${day}T${time}:00${sign}${String(Math.abs(offset)).padStart(2,'0')}:00`);};
export const HIJRI=['Muharam','Safar','Rabiul Awal','Rabiul Akhir','Jumadil Awal','Jumadil Akhir','Rajab','Syaban','Ramadan','Syawal','Zulkaidah','Zulhijah'];
export const HIJRI_EN=['Muharram','Safar','Rabi I','Rabi II','Jumada I','Jumada II','Rajab',"Sha'ban",'Ramadan','Shawwal',"Dhu al-Qadah",'Dhu al-Hijjah'];
const hFormats=new Map();
export function hijri(d,l=SITES[0]){const tz='UTC';if(!hFormats.has(tz)){const fmt=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{timeZone:tz,year:'numeric',month:'numeric',day:'numeric'});if(fmt.resolvedOptions().calendar!=='islamic-umalqura')throw new Error('Kalender Umm al-Qura tidak didukung perangkat ini.');hFormats.set(tz,fmt);}const local=new Date(+new Date(d)+Number(l?.offset??7)*3600000);const p=Object.fromEntries(hFormats.get(tz).formatToParts(local).map(x=>[x.type,x.value]));return{day:+p.day,month:+p.month,year:+p.year};}
export function hijriText(d,l,lang='id',withDay=true){try{const h=hijri(d,l);return `${withDay?h.day+' ':''}${(lang==='en'?HIJRI_EN:HIJRI)[h.month-1]} ${h.year} H`;}catch{return lang==='en'?'Umm al-Qura unavailable':'Kalender Umm al-Qura tidak tersedia';}}
export function periods(now,l){const out=[];for(let i=-35;i<355;i++){const d=new Date(+now+i*DAY),h=hijri(d,l);if(h.day===1)out.push({start:isoDay(d,l),...h});}return out;}
// In manual-date mode, resolve the selected Hijri month relative to the
// observation date, not to today's date. The ±5-day limit is an application
// safeguard shared with calculateHisab; Umm al-Qura is only an index.
export function periodNearObservationDate(observationDate, month, location) {
 const ms=typeof observationDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(observationDate)?Date.parse(`${observationDate}T00:00:00Z`):NaN;
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==observationDate||!Number.isInteger(month)||month<1||month>12) throw new RangeError('Tanggal pengamatan atau bulan Hijriah tidak valid.');
 for(let offset=-5;offset<=5;offset++) {
  const start=new Date(ms+offset*DAY).toISOString().slice(0,10);
  const h=hijri(localTime(start,'12:00',location),location);
  if(h.day===1&&h.month===month) return {start,...h};
 }
 throw new RangeError('Tidak ada tanggal 1 acuan Umm al-Qura untuk bulan yang dipilih dalam 5 hari dari tanggal pengamatan.');
}
export const phaseNames=[['Bulan Baru','New Moon'],['Sabit Awal','Waxing Crescent'],['Perbani Awal','First Quarter'],['Cembung Awal','Waxing Gibbous'],['Bulan Purnama','Full Moon'],['Cembung Akhir','Waning Gibbous'],['Perbani Akhir','Last Quarter'],['Sabit Akhir','Waning Crescent']];
export function phaseIndex(angle){return angle<5||angle>=355?0:angle<84?1:angle<96?2:angle<175?3:angle<185?4:angle<264?5:angle<276?6:7;}
export function lunar(d){const angle=MoonPhase(d),i=Illumination('Moon',d);return{angle,phase:phaseIndex(angle),elongation:AngleFromSun('Moon',d),illumination:100*i.phase_fraction,age:(+d-SearchMoonPhase(0,d,-32).date)/DAY,distance:i.geo_dist*KM_PER_AU};}
export function position(body,d,l){const obs=new Observer(l.lat,l.lon,l.elev),e=Equator(body,d,obs,true,true),h=Horizon(d,obs,e.ra,e.dec,'normal');return {alt:h.altitude,az:h.azimuth,dec:e.dec,ra:e.ra,dist:e.dist*KM_PER_AU};}
export function sunsetTime(day,l=SITES[0]){if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;try{const check=new Date(`${day}T12:00:00.000Z`);if(!Number.isFinite(check.getTime())||check.toISOString().slice(0,10)!==day)return null;const start=localTime(day,'00:00',l);if(!Number.isFinite(start.getTime()))return null;const result=SearchRiseSet('Sun',new Observer(l.lat,l.lon,l.elev),-1,start,1);return result?.date||null;}catch{return null;}}
export function starPosition(ra,dec,d,l){const h=Horizon(d,new Observer(l.lat,l.lon,l.elev),ra,dec);return{alt:h.altitude,az:h.azimuth};}
const rad=(value)=>value*Math.PI/180;
const deg=(value)=>value*180/Math.PI;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export const meetsMabims=(altitude,elongation)=>Number.isFinite(altitude)&&Number.isFinite(elongation)&&altitude>=3&&elongation>=6.4;
function airlessPosition(body,d,l,geocentric=false){
 const obs=new Observer(l.lat,l.lon,l.elev);
 const e=geocentric?EquatorFromVector(RotateVector(Rotation_EQJ_EQD(d),GeoVector(body,d,true))):Equator(body,d,obs,true,true);
 const h=Horizon(d,obs,e.ra,e.dec);
 return{alt:h.altitude,az:h.azimuth,dec:e.dec,ra:e.ra,dist:e.dist*KM_PER_AU};
}
// The book specifies corrections for positive/negative hc−P, but not equality.
// Reject a narrow floating-point neighbourhood rather than inventing a branch.
export function koreksiTinggiHilalKitab(afterParallax,refraction,dip,semiDiameter){
 if(![afterParallax,refraction,dip,semiDiameter].every(Number.isFinite)) throw new RangeError('Koreksi tinggi hilal tidak valid.');
 if(Math.abs(afterParallax)<1e-10) throw new RangeError('Koreksi hc−P tepat nol tidak ditentukan pada sumber.');
 const secondaryCorrectionsApplied=afterParallax>0;
 return {secondaryCorrectionsApplied,topocentricAltitude:secondaryCorrectionsApplied?afterParallax+refraction+dip-semiDiameter:afterParallax};
}
function adDurrulHilal(sunset,l,elongation,afterConjunction=true){
 // Ad-Durrul Aniq, pembahasan data hilal hlm. 41–43: tinggi markazi,
 // paralaks, refraksi, dip, semidiameter, tinggi sathi, elongasi dan muktsul.
 // Ephemeris dasar tetap Astronomy Engine; koreksi hilal mengikuti rumus kitab.
 const moon=airlessPosition('Moon',sunset,l,true),sun=airlessPosition('Sun',sunset,l,true);
 const horizontalParallax=deg(Math.asin(clamp(6378.14/moon.dist,-1,1)));
 const semiDiameter=.272476*horizontalParallax;
 const dip=(1.76/60)*Math.sqrt(l.elev);
 // Below this application cutoff the book formula is not evaluated; zero
 // would falsely imply an actual refraction value. It is not applied there.
 const refraction=moon.alt>-4.3?.0167/Math.tan(rad(moon.alt+7.31/(moon.alt+4.4))):null;
 const parallax=horizontalParallax*Math.cos(rad(moon.alt));
 const parallaxCorrectedAltitude=moon.alt-parallax;
 // Ad-Durrul Aniq hlm. 28: bila hc − P negatif, jangan tambahkan
 // refraksi, dip, atau semidiameter; koreksi lanjutan hanya untuk hasil positif.
 const {secondaryCorrectionsApplied,topocentricAltitude}=koreksiTinggiHilalKitab(parallaxCorrectedAltitude,refraction??0,dip,semiDiameter);
 const azimuthComparison=bookAzimuthDifference(moon.az,sun.az),azimuthDifference=azimuthComparison.raw;
 const topocentricElongation=deg(Math.acos(clamp(Math.sin(rad(topocentricAltitude))*Math.sin(rad(sun.alt))+Math.cos(rad(topocentricAltitude))*Math.cos(rad(sun.alt))*Math.cos(rad(azimuthDifference)),-1,1)));
 const altitudeDifference=moon.alt-sun.alt;
 const angularDistance=deg(Math.acos(clamp(Math.cos(rad(azimuthDifference))*Math.cos(rad(altitudeDifference)),-1,1)));
 // Muktsul adalah perkiraan durasi setelah ghurub (hc × 4 menit). Bila hc
 // tidak positif, kitab tidak memberikan waktu terbenam hilal taqribi.
 const muktsulApplicable=afterConjunction&&moon.alt>0;
 const muktsulReason=!afterConjunction?'before-conjunction':moon.alt<=0?'nonpositive-altitude':null;
 const muktsulMinutes=muktsulApplicable?moon.alt*4:null;
 // This is a conservative application safeguard, not a rule stated by the book.
 const estimatedMoonsetReason=muktsulApplicable&&topocentricAltitude<=0?'nonpositive-book-altitude':null;
 return{moon,sun,geocentricAltitude:moon.alt,parallaxCorrectedAltitude,secondaryCorrectionsApplied,topocentricAltitude,horizontalParallax,parallax,refraction,dip,semiDiameter,elongation,topocentricElongation,illumination:100*Illumination('Moon',sunset).phase_fraction,illuminationSource:'Astronomy Engine phase fraction (hybrid; book-table illumination not integrated into this result)',muktsulApplicable,muktsulReason,muktsulMinutes,estimatedMoonsetReason,estimatedMoonset:muktsulApplicable&&!estimatedMoonsetReason?new Date(+sunset+muktsulMinutes*60000).toISOString():null,azimuthDifference,azimuthComparison,azimuthConvention:'book-raw-v1',altitudeDifference,angularDistance,position:azimuthComparison.bookPosition,meets:afterConjunction?meetsMabims(topocentricAltitude,elongation):null};
}
// Umm al-Qura is an index for selecting a month, not a local determination.
// Compare the local date used for the first post-conjunction sunset with the
// civil date preceding that reference; callers must disclose any mismatch.
export function hisabDateContext(period, location, sunset) {
 const start=period?.start;
 if(typeof start!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(start)) return null;
 const reference=Date.parse(`${start}T00:00:00Z`), instant=+new Date(sunset);
 if(!Number.isFinite(reference)||new Date(reference).toISOString().slice(0,10)!==start||!Number.isFinite(instant)||!Number.isFinite(Number(location?.offset))) return null;
 const observation=isoDay(new Date(instant),location);
 const offsetDays=(Date.parse(`${observation}T00:00:00Z`)-(reference-DAY))/DAY;
 return {referenceDate:start,observationDate:observation,offsetFromReferenceEveDays:offsetDays};
}
export function calculateHisab(period,l,method='comparison',observationMode='after-conjunction',observationDate=null){
 if(!['after-conjunction','reference-eve','manual-date'].includes(observationMode))throw new Error('Pilihan sunset tidak valid.');
 if(!['comparison','mabims'].includes(method))throw new Error('Metode hisab belum didukung.');
 if(!period?.start||period.day!==1)throw new Error('Tanggal acuan harus merupakan tanggal 1 bulan Hijriah.');
 if(!l||!Number.isFinite(l.lat)||l.lat < -90||l.lat > 90||!Number.isFinite(l.lon)||l.lon < -180||l.lon > 180||!Number.isFinite(l.elev)||l.elev < -500||l.elev > 9000||!Number.isInteger(l.offset)||l.offset < -12||l.offset > 14)throw new Error('Lokasi pengamatan tidak valid.');
 if(l.elev<0)throw new RangeError('Hisab perbandingan belum mendukung elevasi negatif: koreksi dip kitab tidak terdefinisi untuk nilai tersebut.');
 const start=localTime(period.start,'00:00',l);if(!/^\d{4}-\d{2}-\d{2}$/.test(period.start)||!Number.isFinite(start.getTime())||isoDay(start,l)!==period.start)throw new Error('Tanggal acuan tidak valid.');
 const actual=hijri(localTime(period.start,'12:00',l),l);if(actual.day!==1||actual.month!==period.month||actual.year!==period.year)throw new Error('Tanggal acuan tidak cocok dengan bulan dan tahun Umm al-Qura.');
 const conjunction=SearchMoonPhase(0,new Date(+start-5*DAY),10),conj=conjunction?.date;if(!conj)throw new Error('Ijtimak tidak ditemukan pada rentang pencarian.');
 const referenceMs=Date.parse(`${period.start}T00:00:00Z`);
 const referenceEve=new Date(referenceMs-DAY).toISOString().slice(0,10);
 if(observationMode==='manual-date'){
  const manualMs=typeof observationDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(observationDate)?Date.parse(`${observationDate}T00:00:00Z`):NaN;
  if(!Number.isFinite(manualMs)||new Date(manualMs).toISOString().slice(0,10)!==observationDate||Math.abs(manualMs-referenceMs)>5*DAY) throw new RangeError('Tanggal pengamatan harus valid dan maksimal 5 hari dari tanggal acuan.');
 }
 const sunset=observationMode==='reference-eve'?sunsetTime(referenceEve,l):observationMode==='manual-date'?sunsetTime(observationDate,l):SearchRiseSet('Sun',new Observer(l.lat,l.lon,l.elev),-1,conj,2)?.date;
 if(!sunset)throw new RangeError('Matahari terbenam tidak ditemukan untuk lokasi dan tanggal ini.');
 const moon=position('Moon',sunset,l),sun=position('Sun',sunset,l),elongation=AngleFromSun('Moon',sunset),age=(sunset-conj)/3600000,afterConjunction=age>0;
 // Before conjunction the Moon is not a new crescent; do not call the
 // threshold result unmet or met, even if its absolute separation is large.
 const modern={moon,sun,elongation,age,illumination:100*Illumination('Moon',sunset).phase_fraction,meets:afterConjunction?meetsMabims(moon.alt,elongation):null,engine:'Astronomy Engine 2.1.19'};
 const adDurrul=adDurrulHilal(sunset,l,elongation,afterConjunction);
 // Target awal bulan memakai ijtimak akhir bulan sebelumnya; hasil kitab ditampilkan terpisah.
 adDurrul.ijtima=null;
 if(Number.isInteger(period.year)&&Number.isInteger(period.month)&&period.month>=1&&period.month<=12){try{const closingMonth=period.month===1?12:period.month-1,closingYear=period.month===1?period.year-1:period.year;adDurrul.ijtima=ijtimaAdDurrul(closingYear,closingMonth);}catch(error){if(!(error instanceof RangeError))throw error;}}
 // Independent book-table track: its fixed-table sunset and observation date
 // can differ from the modern track. Never substitute its values into the
 // modern MABIMS criterion or label the hybrid track a pure book result.
 adDurrul.tableTrack = {status:'unavailable',reason:'Bulan, lokasi, atau tanggal belum dapat diproses dengan tabel kitab.'};
 if (Number.isInteger(period.year) && Number.isInteger(period.month)) {
  const month = period.month === 1 ? 12 : period.month - 1;
  const year = period.month === 1 ? period.year - 1 : period.year;
  try {
   const track = rangkaianHilalKitab({year,month,latitude:l.lat,longitude:l.lon,elevation:l.elev,zone:l.offset});
   const conjunctionDay = track.observation.conjunction.utc.slice(0,10);
   const bookDeltaT = /^\d{4}-\d{2}-\d{2}$/.test(conjunctionDay) ? deltaTAdDurrul({year:Number(conjunctionDay.slice(0,4)),month:Number(conjunctionDay.slice(5,7)),day:Number(conjunctionDay.slice(8,10))}) : null;
   adDurrul.tableTrack = {
    status:'estimated', input:{year,month,latitude:l.lat,longitude:l.lon,elevation:l.elev,zone:l.offset},
    conjunctionUtc:track.observation.conjunction.utc,
    deltaTBookApprox:bookDeltaT?.seconds ?? null, deltaTEngine:track.observation.conjunction.deltaTSeconds,
    observationDate:track.observation.observationDate,
    sunsetUtc:track.observation.sunsetUtc,
    sunsetLmt:track.observation.sunset.lmt.time,
    recomputedSunsetLmtHours:track.horizon.sunsetLmtHours,
    altitude:track.horizon.hcPrime,
    geocentricAltitude:track.horizon.hc,
    elongation:track.horizon.elongation,
    bookElongation:track.horizon.elongationBook,
    illumination:track.horizon.illumination.percent,
    source:'Ad-Durrul Aniq hlm. 21, 25–29, 41–43, 224–256; tabel dan waktu perkiraan',
    assumptions:'ET≈TT, ΔT Astronomy Engine, UT≈UTC, ghurub tabel tetap tidak spesifik tahun; bukan keputusan visibilitas.',
   };
  } catch (error) {
   if (!(error instanceof RangeError)) throw error;
   adDurrul.tableTrack = {status:'unavailable',reason:error.message};
  }
 }
 const comparison={altitudeDifference:modern.moon.alt-adDurrul.topocentricAltitude,elongationDifference:modern.elongation-adDurrul.elongation,note:'Diagnostic only: the models use different altitude corrections; this is not an accuracy verdict.'};
 return{id:crypto.randomUUID(),created:new Date().toISOString(),period,loc:l,method:'comparison',observationMode,observationDate:observationMode==='manual-date'?observationDate:null,conj:conj.toISOString(),sunset:sunset.toISOString(),moon,sun,elongation,age,meets:modern.meets,models:{modern,adDurrul},comparison,criteria:{name:'MABIMS 2021',minAltitude:3,minElongation:6.4},audit:{schema:'pfi-hisab-v2',modernEngine:'Astronomy Engine 2.1.19',kitabReference:'Ad-Durrul Aniq terjemahan Kemenag RI 2025, hlm. 8–11, 28–29, 39–43, dan tabel 224–231',kitabModelStatus:'hybrid-corrections',tableTrackStatus:adDurrul.tableTrack.status,verifiedKitabScope:'Tabel ijtimak dan delapan ta’dil; koreksi hilal hc, HP, P, Ref, Dip, sdc, hc′, elongasi, muktsul, z, Y, dan C',pendingKitabScope:'Penyatuan waktu observasi tabel dengan ephemeris modern, rangkaian gerhana kitab lengkap dan validasi independen',ephemerisBase:'Astronomy Engine 2.1.19',locationSource:l.source||'catalog',locationAccuracy:Number.isFinite(l.accuracy)?l.accuracy:null,calculatedAt:new Date().toISOString()}};
}
export function qibla(l){
 if(!l||!Number.isFinite(l.lat)||Math.abs(l.lat)>90||!Number.isFinite(l.lon)||Math.abs(l.lon)>180)throw new RangeError('Koordinat kiblat tidak valid.');
 const r=Math.PI/180,y1=l.lat*r,y2=21.4225*r,dl=(39.8262-l.lon)*r;
 const x=Math.cos(y1)*Math.sin(y2)-Math.sin(y1)*Math.cos(y2)*Math.cos(dl),y=Math.cos(y2)*Math.sin(dl),dot=clamp(Math.sin(y1)*Math.sin(y2)+Math.cos(y1)*Math.cos(y2)*Math.cos(dl),-1,1),separation=Math.atan2(Math.hypot(x,y),dot);
 // At a geographic pole the local north/east frame and compass bearing are
 // not uniquely defined; different longitudes denote the same physical point.
 const reason=Math.abs(l.lat)===90?'geographic-pole':Math.hypot(x,y)<1e-12?'coincident-or-antipodal':null;
 return{angle:reason?null:(Math.atan2(y,x)/r+360)%360,km:6371*separation,reason};
}
export function prayers(day,l){
 const start=localTime(day,'00:00',l),end=+start+DAY,o=new Observer(l.lat,l.lon,l.elev);
 const withinDay=d=>d && +d>=+start && +d<end?d:undefined;
 // An Asr after local midnight can follow the preceding day's transit when
 // longitude and fixed time zone are far apart. Inspect both nearby transits.
 const previous=SearchHourAngle('Sun',o,0,new Date(+start-DAY*1.1)).time.date;
 const next=SearchHourAngle('Sun',o,0,new Date(+previous+60000)).time.date;
 const following=SearchHourAngle('Sun',o,0,new Date(+next+60000)).time.date;
 const transits=[previous,next,following];
 const daylightTransit=d=>{
  // The meridian-based noon/shadow method is undefined at either pole.
  if(Math.abs(l.lat)===90)return null;
  const dec=position('Sun',d,l).dec;
  const zenithDistance=Math.abs(l.lat-dec);
  return zenithDistance<90?{date:d,asrAltitude:deg(Math.atan(1/(1+Math.tan(rad(zenithDistance)))))}:null;
 };
 const daylight=transits.map(daylightTransit).filter(Boolean);
 const dhuhr=daylight.map(t=>withinDay(t.date)).find(Boolean);
 const asr=daylight.map(t=>{
  const nextTransit=SearchHourAngle('Sun',o,0,new Date(+t.date+60000)).time.date;
  const crossing=SearchAltitude('Sun',o,-1,t.date,1,t.asrAltitude)?.date;
  return crossing && crossing<nextTransit?withinDay(crossing):undefined;
 }).find(Boolean);
 return [
  ['Subuh','Fajr',withinDay(SearchAltitude('Sun',o,1,start,1,-20)?.date)],
  ['Terbit','Sunrise',withinDay(SearchRiseSet('Sun',o,1,start,1)?.date)],
  ['Zuhur','Dhuhr',dhuhr],['Asar','Asr',asr],
  ['Magrib','Maghrib',withinDay(SearchRiseSet('Sun',o,-1,start,1)?.date)],
  ['Isya','Isha',withinDay(SearchAltitude('Sun',o,-1,start,1,-18)?.date)]
 ];
}
export function eclipses(date){const lunar=SearchLunarEclipse(date),solar=SearchGlobalSolarEclipse(date);return[{body:'Moon',kind:lunar.kind,date:lunar.peak.date,obscuration:lunar.obscuration},{body:'Sun',kind:solar.kind,date:solar.peak.date,obscuration:solar.obscuration}].sort((a,b)=>a.date-b.date);}
// Classify the model phase from contact intervals, independently of the
// observer's horizon. Exact contact instants are boundaries, not interiors.
export function eclipsePhaseAt(now, body, kind, start, end, contacts={}) {
 const t=+new Date(now), a=+new Date(start), b=+new Date(end);
 if (![t,a,b].every(Number.isFinite) || a>=b || t<a || t>b) return null;
 const contactTime=value=>value == null ? null : +new Date(value);
 const inside=(begin,end)=>{
  const x=contactTime(begin),y=contactTime(end);
  return Number.isFinite(x)&&Number.isFinite(y)&&x<y&&t>x&&t<y;
 };
 const contactPoints=[start,end,contacts.partialBegin,contacts.partialEnd,contacts.totalBegin,contacts.totalEnd].map(contactTime).filter(Number.isFinite);
 if (contactPoints.includes(t)) return 'contact';
 if (inside(contacts.totalBegin,contacts.totalEnd)) return body==='Sun'&&kind==='annular'?'annular':'total';
 if (body==='Sun' || inside(contacts.partialBegin,contacts.partialEnd)) return 'partial';
 return 'penumbral';
}
// Determine whether the refracted centre is above a level horizon at any
// point in the contact interval. This is geometric/atmospheric modelling,
// not visibility in weather, terrain, twilight or with a real instrument.
// Null represents a search failure or a numerically ambiguous grazing event.
export function centreAboveHorizonDuring(body,start,end,l){
 const a=new Date(start),b=new Date(end);
 if(start==null||end==null||!['Sun','Moon'].includes(body)||!Number.isFinite(+a)||!Number.isFinite(+b)||+a>=+b)return null;
 try {
  if(position(body,a,l).alt>0||position(body,b,l).alt>0)return true;
  // Horizon(..., 'normal') applies standard refraction to the geometric
  // centre. SearchAltitude itself is airless; invert that SAME refraction at
  // apparent altitude zero to search for the centre crossing, not its limb.
  const target=InverseRefraction('normal',0);
  const crossing=SearchAltitude(body,new Observer(l.lat,l.lon,l.elev),1,a,(+b-+a)/DAY,target)?.date;
  if(!crossing||+crossing>=+b)return false;
  const probe=new Date(+crossing+Math.min(1000,(+b-+crossing)/2));
  return position(body,probe,l).alt>0?true:null;
 } catch {return null;}
}
export function eclipseTimeline(date,l=SITES[0]){
 const now=new Date(date),searchStart=new Date(+now-2*DAY),observer=new Observer(l.lat,l.lon,l.elev);
 let lunar=SearchLunarEclipse(searchStart),lunarHalf=Math.max(lunar.sd_penum,lunar.sd_partial,lunar.sd_total)*60000;
 let lunarStart=new Date(+lunar.peak.date-lunarHalf),lunarEnd=new Date(+lunar.peak.date+lunarHalf);
 if(lunarEnd<now){lunar=SearchLunarEclipse(now);lunarHalf=Math.max(lunar.sd_penum,lunar.sd_partial,lunar.sd_total)*60000;lunarStart=new Date(+lunar.peak.date-lunarHalf);lunarEnd=new Date(+lunar.peak.date+lunarHalf);}
 let solar=SearchLocalSolarEclipse(searchStart,observer),solarStart=solar.partial_begin.time.date,solarEnd=solar.partial_end.time.date;
 if(solarEnd<now){solar=SearchLocalSolarEclipse(now,observer);solarStart=solar.partial_begin.time.date;solarEnd=solar.partial_end.time.date;}
 const make=(body,kind,obscuration,start,peak,end,visible=true,currentVisible=visible,contacts={})=>{
  const withinContacts=now>=start&&now<=end,active=withinContacts&&currentVisible,progress=withinContacts?clamp((now-start)/(end-start),0,1):0;
  const geometricPhase=withinContacts?eclipsePhaseAt(now,body,kind,start,end,contacts):null;
  const phase=withinContacts&&!currentVisible?'below-horizon':geometricPhase||'upcoming';
  return{body,kind,obscuration,start:start.toISOString(),peak:peak.toISOString(),end:end.toISOString(),active,withinContacts,progress,phase,geometricPhase,visible,currentVisible,contacts};
 };
 const lunarAltitudes={start:position('Moon',lunarStart,l).alt,peak:position('Moon',lunar.peak.date,l).alt,end:position('Moon',lunarEnd,l).alt,current:position('Moon',now,l).alt};
 const solarVisible=solar.peak.altitude>0?true:centreAboveHorizonDuring('Sun',solarStart,solarEnd,l),solarCurrentAltitude=position('Sun',now,l).alt;
 const lunarVisible=lunarAltitudes.peak>0?true:centreAboveHorizonDuring('Moon',lunarStart,lunarEnd,l);
 return[
  make('Sun',solar.kind,solar.obscuration,solarStart,solar.peak.time.date,solarEnd,solarVisible,solarCurrentAltitude>0,{totalBegin:solar.total_begin?.time.date?.toISOString()||null,totalEnd:solar.total_end?.time.date?.toISOString()||null,peakAltitude:solar.peak.altitude,currentAltitude:solarCurrentAltitude}),
  make('Moon',lunar.kind,lunar.obscuration,lunarStart,lunar.peak.date,lunarEnd,lunarVisible,lunarAltitudes.current>0,{penumbralBegin:lunarStart.toISOString(),partialBegin:lunar.sd_partial?new Date(+lunar.peak.date-lunar.sd_partial*60000).toISOString():null,totalBegin:lunar.sd_total?new Date(+lunar.peak.date-lunar.sd_total*60000).toISOString():null,totalEnd:lunar.sd_total?new Date(+lunar.peak.date+lunar.sd_total*60000).toISOString():null,partialEnd:lunar.sd_partial?new Date(+lunar.peak.date+lunar.sd_partial*60000).toISOString():null,penumbralEnd:lunarEnd.toISOString(),penumbralSemiDuration:lunar.sd_penum,partialSemiDuration:lunar.sd_partial,totalSemiDuration:lunar.sd_total,...lunarAltitudes}),
 ].sort((a,b)=>new Date(a.start)-new Date(b.start));
}
export const eventTypes={full:['Fase Bulan','Moon phase'],new:['Ijtimak','Conjunction'],rukyat:['Rukyat','Observation'],quarter:['Fase Bulan','Moon phase']};
function event(type,d,l,title,en,desc,descEn){return{id:`${type}-${d.toISOString().slice(0,16)}-${l.id}`,type,date:d.toISOString(),title,en,desc,descEn,loc:l};}
function newEvents(d,l){
 const monthDate=new Date(+d+3*DAY),h=(()=>{try{return hijri(monthDate,l)}catch{return null}})();
 const n=h?`${HIJRI[h.month-1]} ${h.year} H`:'(kalender Hijriah tidak tersedia)',ne=h?`${HIJRI_EN[h.month-1]} ${h.year}`:'(Hijri calendar unavailable)';
 const conjunction=event('new',d,l,`Ijtimak ${n}`,`${ne} conjunction`,'Saat bujur ekliptika Bulan dan Matahari berimpit. Ijtimak bukan penetapan awal bulan.','The Sun and Moon share the same ecliptic longitude. This is not an official month declaration.');
 const sunset=SearchRiseSet('Sun',new Observer(l.lat,l.lon,l.elev),-1,d,2)?.date;
 // No sunset within two days (e.g. polar day): omit the suggestion, never invent a time.
 return sunset?[conjunction,event('rukyat',sunset,l,`Rukyatul Hilal ${n}`,`${ne} crescent watch`,'Usulan waktu pengamatan hilal pada terbenam Matahari pertama setelah ijtimak. Bukan jadwal kegiatan resmi.','A suggested observing time at the first sunset following conjunction, not an official event.')]:[conjunction];
}
function fullEvent(d,l){return event('full',d,l,'Bulan Purnama','Full Moon','Puncak fase purnama, ketika sisi Bulan yang menghadap Bumi hampir seluruhnya diterangi Matahari.','The full Moon is nearly fully illuminated as seen from Earth.');}
export function agenda(now,l){
 const current=new Date(now),previous=SearchMoonPhase(0,current,-32).date;
 const next=SearchMoonPhase(0,current,32).date,full=SearchMoonPhase(180,current,32).date;
 // A conjunction may already have occurred while its first subsequent sunset
 // is still ahead. Keep that upcoming watch, but never return past events.
 const candidates=[fullEvent(full,l),...newEvents(previous,l),...newEvents(next,l)];
 return [...new Map(candidates.filter(e=>new Date(e.date)>=current).map(e=>[e.id,e])).values()]
  .sort((a,b)=>new Date(a.date)-new Date(b.date));
}
export function monthEvents(y,m,l){const start=localTime(`${y}-${String(m+1).padStart(2,'0')}-01`,'00:00',l),last=new Date(Date.UTC(y,m+1,1)-l.offset*3600000),arr=[];for(const phase of [0,90,180,270]){let d=SearchMoonPhase(phase,new Date(+start-2*DAY),32).date;while(d<last){arr.push(...(phase===0?newEvents(d,l):phase===180?[fullEvent(d,l)]:[event('quarter',d,l,phase===90?'Perbani Awal':'Perbani Akhir',phase===90?'First Quarter':'Last Quarter','Separuh piringan Bulan tampak terang dari Bumi.','Half of the lunar disc is illuminated as seen from Earth.')]));d=SearchMoonPhase(phase,new Date(+d+2*DAY),32).date;}}return arr.filter(e=>new Date(e.date)>=start&&new Date(e.date)<last).sort((a,b)=>new Date(a.date)-new Date(b.date));}
