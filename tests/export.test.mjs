import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculateHisab, SITES } from '../src/lib/astro.js';
import { exportReport, reportSections, resultRows, wrapCanvasText } from '../src/lib/export.js';
import { buildReportPdf, wrapPdfText } from '../src/lib/pdf-report.js';

test('hisab report export requires an accountable signed-in publisher', async () => {
  const site = SITES.find((item) => item.id === 'tasik');
  const result = calculateHisab({ start: '2013-08-08', day: 1, month: 10, year: 1434 }, site);
  await assert.rejects(exportReport(result, 'id', 'pdf'), /Masuk ke akun PFI/);
});

test('hisab report marks muktsul unavailable instead of inventing a moonset below the horizon', () => {
  const site = SITES.find((item) => item.id === 'tasik');
  const result = calculateHisab({ start: '2026-07-15', day: 1, month: 2, year: 1448 }, site);
  const kitabRows = Object.fromEntries(reportSections(result, 'id')[2].rows);
  assert.equal(kitabRows['Muktsul hilal'], 'Tidak dihitung (hc tidak positif)');
  assert.equal(kitabRows['Perkiraan Bulan terbenam'], '—');
});

test('report flags the book horizon conflict including old saved results',()=>{
 const site={...SITES[0],city:'Sampang',lat:-7.2,lon:113.25,elev:5,offset:7};
 const r=calculateHisab({start:'2013-07-09',day:1,month:9,year:1434},site);
 const k=r.models.adDurrul;
 assert.ok(k.geocentricAltitude>0 && k.topocentricAltitude<0);
 // Older saved results may still contain an unguarded moonset timestamp.
 k.estimatedMoonset='2013-07-08T11:00:00.000Z';
 const rows=Object.fromEntries(reportSections(r,'id')[2].rows);
 assert.match(rows['Keterangan muktsul'],/Hanya aritmetika.*hc′ tidak positif/);
 assert.equal(rows['Perkiraan Bulan terbenam'],'—');
 const english=Object.fromEntries(reportSections(r,'en')[2].rows);
 assert.match(english['Duration interpretation'],/Arithmetic/);
 assert.equal(english['Estimated moonset'],'—');
});

test('hisab report preserves seconds and formats angular results as DMS', () => {
  const site = SITES.find((item) => item.id === 'tasik');
  const result = calculateHisab({ start: '2013-08-08', day: 1, month: 10, year: 1434 }, site);
  const rows = Object.fromEntries(resultRows(result, 'id'));
  assert.match(rows['Ijtimak tabel kitab'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  assert.match(rows['Waktu ijtimak'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  assert.match(rows['Matahari terbenam'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  for (const label of ['Tinggi Bulan modern', 'Tinggi Ad-Durrul Aniq', 'Tinggi geosentris (kitab)', 'Elongasi geosentris', 'Azimut Bulan', 'Azimut Matahari']) {
    assert.match(rows[label], /^−?\d+° \d{2}′ \d{2}\.\d{2}″$/, label);
  }
  const sections = reportSections(result, 'id');
  assert.deepEqual(sections.map((section) => section.title), ['Ringkasan perhitungan', 'Astronomi modern', 'Koreksi Ad-Durrul Aniq', 'Perkiraan tabel kitab terpisah', 'Sumber dan jejak audit']);
  const kitabRows = Object.fromEntries(sections[2].rows);
  for (const label of ['Tinggi Matahari (hm)', 'Azimut Bulan (azc)', 'Azimut Matahari (azm)', 'Paralaks horizontal (HP)', 'Paralaks Bulan (P)', 'Setelah paralaks (hc−P)', 'Refraksi', 'Kerendahan ufuk', 'Semidiameter Bulan', 'Tinggi terkoreksi', 'Elongasi geosentris', 'Elo′ rumus kitab (hibrida)', 'Beda azimut (z)', 'Beda tinggi (Y)', 'Jarak sudut (C)']) {
    assert.match(kitabRows[label], /^−?\d+° \d{2}′ \d{2}\.\d{2}″$/, label);
  }
  assert.match(kitabRows['Ijtimak kitab UTC (ΔT Astronomy Engine)'], /2013-08-06T/);
  assert.match(kitabRows['T1 (212.2495°)'], /hari/);
  assert.match(kitabRows['Jarak Bumi–Bulan (r)'], /^[\d.]+ km$/);
  assert.match(kitabRows['Perkiraan Bulan terbenam'], /\b\d{2}[:.]\d{2}[:.]\d{2}\b/);
  assert.match(kitabRows['Nurul Hilal (ephemeris hibrida)'], /^\d+\.\d{3}%$/);
  assert.ok(['Selatan menurut tanda z kitab', 'Utara menurut tanda z kitab'].includes(kitabRows['Posisi hilal']));
  const tableRows = Object.fromEntries(sections[3].rows);
  assert.match(tableRows['Nurul Hilal tabel kitab'], /^\d+\.\d{3}%$/);
  const auditRows = Object.fromEntries(sections[4].rows);
  assert.match(auditRows['Status model kitab'], /Koreksi hibrida/);
  assert.match(auditRows['Cakupan kitab terverifikasi'], /hc′/);
  assert.match(auditRows['Cakupan kitab tertunda'], /waktu observasi tabel/i);
});

test('report supports custom UTC+14 without an invalid IANA time zone', () => {
  const site = { ...SITES[0], id: 'custom', offset: 14 };
  const result = calculateHisab({ start: '2013-08-08', day: 1, month: 10, year: 1434 }, site);
  const rows = Object.fromEntries(resultRows(result, 'id'));
  assert.match(rows['Waktu ijtimak'], /UTC\+14/);
  assert.match(rows['Matahari terbenam'], /UTC\+14/);
});

test('report discloses its calendar reference and first post-conjunction sunset date',()=>{
  const site=SITES.find(item=>item.id==='tasik');
  const result=calculateHisab({start:'2026-02-18',year:1447,month:9,day:1},site);
  const rows=Object.fromEntries(resultRows(result,'id'));
  assert.equal(rows['Tanggal 1 acuan Umm al-Qura'],'2026-02-18');
  assert.match(rows['Pemilihan sunset'],/tanggal lokal 2026-02-18; berbeda dari hari sebelum acuan/);
  const summary=Object.fromEntries(reportSections(result,'id')[0].rows);
  assert.equal(summary['Tanggal 1 acuan Umm al-Qura'],'2026-02-18');
  assert.match(summary['Pemilihan sunset'],/Bukan penetapan/);
});

test('muktsul report carries rounded seconds into the next minute',()=>{
  const site=SITES.find(item=>item.id==='tasik');
  const result=calculateHisab({start:'2013-08-08',year:1434,month:10,day:1},site);
  result.models.adDurrul.muktsulApplicable=true;
  result.models.adDurrul.muktsulMinutes=3+59.7/60;
  assert.equal(Object.fromEntries(reportSections(result,'id')[2].rows)['Muktsul hilal'],'4:00');
});

test('report records pre-conjunction sunset without declaring new-crescent thresholds',()=>{
 const site=SITES.find(s=>s.id==='tasik');
 const r=calculateHisab({start:'2026-02-18',year:1447,month:9,day:1},site,'comparison','reference-eve');
 const rows=Object.fromEntries(resultRows(r,'id'));
 assert.match(rows['Pemilihan sunset'],/Sunset sehari sebelum acuan; tanggal lokal 2026-02-17/);
 assert.match(rows['Sunset − ijtimak'],/^-/);
 assert.match(rows['Ambang hilal baru'],/Tidak dievaluasi/);
 assert.equal(Object.fromEntries(reportSections(r,'id')[2].rows)['Muktsul hilal'],'Tidak dihitung sebelum ijtimak');
});

test('report names user-selected sunset date without implying an official decision',()=>{
 const site=SITES.find(s=>s.id==='tasik');
 const r=calculateHisab({start:'2026-02-18',year:1447,month:9,day:1},site,'comparison','manual-date','2026-02-19');
 const rows=Object.fromEntries(resultRows(r,'id'));
 assert.match(rows['Pemilihan sunset'],/pilihan pengguna 2026-02-19/);
 assert.match(rows['Pemilihan sunset'],/Bukan penetapan/);
});


test('report preserves both local threshold outcomes and does not turn null into false',()=>{
 const site=SITES.find(s=>s.id==='tasik'), p={start:'2026-02-18',year:1447,month:9,day:1};
 for(const mode of ['after-conjunction','reference-eve']){
  const r=calculateHisab(p,site,'comparison',mode), rows=Object.fromEntries(resultRows(r,'id'));
  for(const [key,value] of [['Hasil ambang lokal modern',r.models.modern.meets],['Hasil ambang lokal hibrida kitab',r.models.adDurrul.meets]]){
   assert.equal(rows[key],value===null?'Tidak dievaluasi atau tidak tersedia':value?'Memenuhi ambang lokal':'Belum memenuhi ambang lokal');
   assert.equal(Object.fromEntries(reportSections(r,'id')[0].rows)[key],rows[key]);
  }
  if(mode==='reference-eve') assert.equal(rows['Hasil ambang lokal modern'],'Tidak dievaluasi atau tidak tersedia');
 }
 const r=calculateHisab(p,site);r.models.modern.meets=undefined;
 assert.equal(Object.fromEntries(resultRows(r,'en'))['Modern local threshold result'],'Not evaluated or unavailable');
});


test('PNG report wraps long values and unbroken strings to measured column width',()=>{
 const context={measureText: text=>({width:[...text].length*10})};
 const text='Sunset pertama setelah ijtimak; tanggal lokal 2026-02-18; berbeda dari hari sebelum acuan. Bukan penetapan awal bulan.';
 for(const sample of [text,'a'.repeat(52),'label\nbaris baru']) {
  const lines=wrapCanvasText(context,sample,100);
  assert.ok(lines.every(line=>context.measureText(line).width<=100));
  assert.equal(lines.join('').replace(/\s/g,''),sample.replace(/\s/g,''));
 }
});

test('PNG export draws wrapped report within its computed canvas height',async()=>{
 const originalDocument=globalThis.document,originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL;
 const calls=[],ctx={font:'',fillStyle:'',measureText:text=>({width:[...String(text)].length*12}),fillRect(){},fillText(text,x,y){calls.push({text:String(text),x,y});}};
 const canvas={width:0,height:0,getContext:()=>ctx,toBlob:cb=>cb(new Blob(['png']))};
 globalThis.document={createElement:type=>type==='canvas'?canvas:{click(){},remove(){}},body:{append(){}}};
 URL.createObjectURL=()=> 'blob:test';URL.revokeObjectURL=()=>{};
 try {
  const site=SITES.find(s=>s.id==='tasik'),r=calculateHisab({start:'2026-02-18',year:1447,month:9,day:1},site,'comparison','reference-eve');
  await exportReport(r,'id','png',{publisher:{id:'test'}});
  assert.ok(calls.every(call=>call.y<canvas.height));
  assert.ok(calls.some(call=>call.text.includes('Tidak dievaluasi')));
  assert.ok(calls.some(call=>call.text.includes('Bukan penetapan')));
  const valueLines=calls.filter(call=>call.x===445);
  assert.ok(valueLines.every(call=>ctx.measureText(call.text).width<=750));
 } finally {globalThis.document=originalDocument;URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;}
});


test('report does not present unavailable refraction as zero',()=>{
 const r=calculateHisab({start:'2026-02-18',year:1447,month:9,day:1},SITES[0],'comparison','manual-date','2026-02-16');
 assert.equal(Object.fromEntries(reportSections(r,'id')[2].rows)['Refraksi'],'Tidak dihitung (hc ≤ −4,3°; batas aplikasi); tidak diterapkan');
});

test('PDF layout wraps Unicode and unbroken values with the embedded font metrics',async()=>{
 const {jsPDF}=await import('jspdf');
 const pdf=new jsPDF({unit:'mm',format:'a4'});
 const regular=await readFile('public/fonts/DejaVuSans.ttf'),bold=await readFile('public/fonts/DejaVuSans-Bold.ttf');
 pdf.addFileToVFS('DejaVuSans.ttf',regular.toString('base64'));pdf.addFont('DejaVuSans.ttf','PFIUnicode','normal');
 pdf.addFileToVFS('DejaVuSans-Bold.ttf',bold.toString('base64'));pdf.addFont('DejaVuSans-Bold.ttf','PFIUnicode','bold');
 pdf.setFont('PFIUnicode','normal');pdf.setFontSize(9.2);
 const sample='Tinggi ≥ 3° dan elongasi − 6,4°; hc′ 12° 34′ 56.78″. '+'x'.repeat(180)+'\nBaris kedua';
 const lines=wrapPdfText(pdf,sample,45,9.2);
 assert.ok(lines.length>3);
 assert.ok(lines.every(line=>pdf.getStringUnitWidth(line,{fontSize:9.2})*9.2/pdf.internal.scaleFactor<=45.001));
 assert.equal(lines.join('').replace(/\s/g,''),sample.replace(/\s/g,''));
});

test('PDF report embeds Unicode fonts and paginates long content inside A4 bounds',async()=>{
 const regular=await readFile('public/fonts/DejaVuSans.ttf'),bold=await readFile('public/fonts/DejaVuSans-Bold.ttf');
 const pdf=await buildReportPdf({
  title:'Laporan Hisab Awal Bulan',lang:'id',layout:'two-column',reportId:'layout-test',
  publisher:{id:'test',name:'W'.repeat(80),org:'M'.repeat(120),verification:'verified'},issuedAt:'2026-12-18T00:00:00Z',logoBytes:null,
  fontBytes:{regular,bold},
  sections:[{title:'Ringkasan perhitungan',rows:[['Definisi ambang lokal','Tinggi ≥ 3° dan elongasi − 6,4°. hc′ 12° 34′ 56.78″'],['Nilai panjang','x'.repeat(12000)]]}],
  notes:'Catatan ≥, −, °, prime ′ dan detik ″ harus tetap terbaca. '.repeat(100),
 });
 assert.ok(pdf.getNumberOfPages()>1);
 assert.ok(pdf.getFontList().PFIUnicode.includes('normal'));
 assert.ok(pdf.getFontList().PFIUnicode.includes('bold'));
 const output=Buffer.from(pdf.output('arraybuffer')).toString('latin1');
 assert.match(output,/Identity-H/);
 for(const pageContent of pdf.internal.pages.slice(1)){
  const content=pageContent.join('\n');
  for(const match of content.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?) Td/g)){
   const x=Number(match[1]),y=Number(match[2]);
   assert.ok(x>=0&&x<=595.3,`text x outside A4: ${x}`);
   assert.ok(y>=0&&y<=841.9,`text y outside A4: ${y}`);
  }
 }
});

test('report discloses the literal book azimuth and the seam ambiguity',()=>{
 const site={...SITES[0],lat:63,lon:-180,elev:0,offset:0};
 const result=calculateHisab({start:'2026-07-15',year:1448,month:2,day:1},site,'comparison','manual-date','2026-07-10');
 const rows=Object.fromEntries(reportSections(result,'id')[2].rows);
 assert.match(rows['Konvensi azimut'],/tanpa normalisasi/);
 assert.match(rows['Beda azimut (z)'],/^−/);
 assert.match(rows['Beda azimut terpendek (diagnostik)'],/^\d/);
 assert.match(rows['Posisi hilal'],/arah fisik tidak disimpulkan/);
 delete result.models.adDurrul.azimuthConvention;
 assert.match(Object.fromEntries(reportSections(result,'id')[2].rows)['Konvensi azimut'],/tidak tercatat/);
});
