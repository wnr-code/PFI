import { normalizeCommunityEvent } from '../src/lib/community-event.js';
import { authorizePostChange, normalizePostEdit, OWNER_AUDIT_REASON, POST_AUDIT_SCHEMA } from '../worker/post-management.js';
import { normalizeGeneralObservation } from '../src/lib/community-observation.js';
import { validCommunityCategory } from '../src/lib/community-categories.js';
/*
 * Dibuat/diperbarui: 2026-11-19
 * Dibuat oleh: AEP
 * GitHub: https://github.com/wnr-code/PFI
 * Maintainer: @wnr-code — https://github.com/wnr-code
 * Dukung pengembang: https://trakteer.id/lanteraku/tip
 */
import express from 'express';
import {randomUUID,createHash} from 'node:crypto';
import {database} from './database.mjs';
import {ensureLegacyGoogleSchema} from './google-schema.mjs';
import {ensureLegacyFanpageSchema} from './fanpage-schema.mjs';
import {sqliteD1Adapter} from './d1-adapter.mjs';
import {legacyGoogleProvisioner} from './legacy-google.mjs';
import {legacyPostView,legacyPostViews,canAccessLegacyPost} from './post-security.mjs';
import {googleFetchRequest,sendGoogleResponse} from './google-http.mjs';
import {
  beginGoogleLogin,googleCallback,googleSession,googleLogout,guardGoogleCsrf,findGoogleSessionUser,googleConfig,clearGoogleAuthCookies,
} from '../worker/google-auth.js';
import {
  DeletionError,DELETE_CONFIRMATIONS,deleteAccount,deleteContent,ownerOverview,requireDeletionConfirmation,
} from '../worker/deletion.js';
import {SITES,calculateHisab,hijri,localTime} from '../src/lib/astro.js';
import {normalizeUsername,normalizeWhatsApp,effectiveRole} from '../worker/user-schema.js';
import {
 FanpageError,ALL_PAGE_PERMISSIONS,canReviewPlatform,canManagePlatform,findInstitutionPage,listInstitutionPages, listPublishableInstitutionPages,
 institutionPageView,listInstitutionPagePosts,updateInstitutionPage,createInstitutionPost,
 updateInstitutionPost,deleteInstitutionPost,listInstitutionManagers,setInstitutionManager,
 removeInstitutionManager,institutionOwnerDashboard,institutionPageForApplicationStatement,
 requirePageAccess,requirePagePermission,normalizeInstitutionApplication,institutionPageSlug,listInstitutionOwnerAccounts,
 listInstitutionComments,deleteInstitutionComment,
} from '../worker/institution-fanpage.js';
const sha=v=>createHash('sha256').update(v).digest('hex'),iso=()=>new Date().toISOString();
const fail=(status,message)=>{const e=new Error(message);e.status=status;throw e;};
function legacyAvatarMime(bytes){
 const starts=(...values)=>values.every((value,index)=>bytes[index]===value);
 if(starts(0xff,0xd8,0xff))return 'image/jpeg';
 if(starts(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a))return 'image/png';
 if(bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return 'image/webp';
 return '';
}
async function legacyAvatarUpload(req){
 const contentType=req.headers['content-type']||'';
 if(!contentType.toLowerCase().startsWith('multipart/form-data')||!Buffer.isBuffer(req.body))fail(400,'Formulir avatar tidak valid.');
 let form;
 try{form=await new Request('http://legacy.local/api/profile/avatar',{method:'POST',headers:{'content-type':contentType},body:req.body}).formData();}
 catch{fail(400,'Formulir avatar tidak valid.');}
 const file=form?.get('avatar');
 if(!file||typeof file.arrayBuffer!=='function')fail(400,'Pilih satu berkas avatar terlebih dahulu.');
 if(file.size<1||file.size>2*1024*1024)fail(413,'Ukuran avatar maksimal 2 MB.');
 const bytes=Buffer.from(await file.arrayBuffer());
 const mime=legacyAvatarMime(bytes);
 if(!mime)fail(415,'Format avatar harus JPEG, PNG, atau WebP.');
 if(bytes.length>2*1024*1024)fail(413,'Ukuran avatar maksimal 2 MB.');
 return {bytes,mime};
}
const text=(v,max,min=0)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,'Isi formulir belum sesuai. Periksa kembali panjang isian.');return v.trim();};
const choice=(v,opts)=>{if(!opts.includes(v))fail(400,'Pilihan tidak valid.');return v;};
const finite=(v,min,max)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail(400,'Koordinat di luar rentang.');return v;};
const account=r=>r?{id:r.id,name:r.name,email:r.email,org:r.org,bio:r.bio,role:effectiveRole(r),verification:effectiveRole(r)==='owner'?'verified':r.verification,reviewNote:r.review_note,created:r.created}:null;
const privateAccount=r=>r?{...account(r),username:r.username||'',avatarUrl:r.avatar_url||'',coverTheme:r.cover_theme||'orbit',whatsapp:r.whatsapp||'',onboardingRequired:Boolean(r.onboarding_required)}:null;
const groups={nusantara:{name:'Jaringan Nusantara',desc:'Kelompok pengamat hilal seluruh Indonesia, dari Sabang hingga Merauke.'},'kelas-falak':{name:'Kelas Falaq',desc:'Komunitas pelajar dan praktikan ilmu falaq untuk hisab dan rukyat.'},'lab-hisab':{name:'Lab Hisab',desc:'Kelompok fokus perhitungan awal bulan dan verifikasi hisab.'}};
function prefs(input){const p={};for(const [key,opts] of Object.entries({site:SITES.map(s=>s.id),theme:['light','dark'],mode:['pemula','profesional'],lang:['id','en']}))if(key in input)p[key]=choice(input[key],opts);if('notify' in input)p.notify=!!input.notify;for(const key of ['saved','favorites','read'])if(Array.isArray(input[key]))p[key]=input[key].slice(-150).map(v=>text(v,180));if(Array.isArray(input.reminders))p.reminders=input.reminders.slice(-80).map(e=>({id:text(e.id,160,1),type:choice(e.type,['full','new','rukyat','quarter']),date:new Date(e.date).toISOString(),title:text(e.title,120,1),en:text(e.en,120,1),desc:text(e.desc,700),descEn:text(e.descEn,700),loc:SITES.find(s=>s.id===e.loc?.id)||SITES[0]}));return p;}
export function createApi(db=database(),options={}){
 ensureLegacyGoogleSchema(db);
 ensureLegacyFanpageSchema(db);
 const falaq=sqliteD1Adapter(db);
 const googleEnv={
  falaq,
  GOOGLE_CLIENT_ID:options.googleClientId??process.env.GOOGLE_CLIENT_ID??'',
  GOOGLE_CLIENT_SECRET:options.googleClientSecret??process.env.GOOGLE_CLIENT_SECRET??'',
  GOOGLE_REDIRECT_URI:options.googleRedirectUri??process.env.GOOGLE_REDIRECT_URI??'',
 };
 const googleDependencies={
  ...(options.googleDependencies||{}),
  provisionIdentity:legacyGoogleProvisioner(falaq),
 };
 const app=express();app.disable('x-powered-by');
 // Proxy headers are opt-in and must only be enabled behind a trusted proxy.
 if(options.trustProxy||process.env.PFI_TRUST_PROXY==='1')app.set('trust proxy',options.trustProxy||1);
 const attempts=new Map();let purgeAt=0;
 app.use((req,res,next)=>{res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');res.set('Referrer-Policy','same-origin');if(!['GET','HEAD','OPTIONS'].includes(req.method)&&(req.get('X-PFI-Request')!=='workspace'||(!req.is('application/json')&&!req.is('multipart/form-data')&&!/^application\/json(?:\s*;|$)/i.test(req.get('content-type')||''))))return res.status(403).json({error:'Gunakan formulir resmi PFI untuk tindakan ini.'});if(Date.now()>purgeAt){purgeAt=Date.now()+900000;db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());for(const[k,v]of attempts)if(v.until<Date.now())attempts.delete(k);}next();});
 app.use(express.json({limit:'5mb'}));
 app.use(async(req,res,next)=>{try{
  const request=googleFetchRequest(req);
  const who=await findGoogleSessionUser(request,googleEnv);
  req.user=who?db.prepare('SELECT * FROM accounts WHERE id=?').get(who.id)||null:null;
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
   const csrfResponse=await guardGoogleCsrf(request,googleEnv);
   if(csrfResponse)return await sendGoogleResponse(res,csrfResponse);
  }
  next();
 }catch(error){next(error);}});
 const runGoogle=handler=>async(req,res,next)=>{try{await sendGoogleResponse(res,await handler(googleFetchRequest(req)));}catch(error){next(error);}};
 const sendDeletion=(req,res,payload,{clearCookies=false}={})=>{
  const headers=clearCookies?clearGoogleAuthCookies(googleFetchRequest(req)):new Headers();
  headers.set('content-type','application/json; charset=utf-8');headers.set('cache-control','no-store');
  const status=payload?.databaseDeleted&&payload?.ok===false?202:200;
  return sendGoogleResponse(res,new Response(JSON.stringify(payload),{status,headers}));
 };
 app.get('/auth/google/start',runGoogle(request=>beginGoogleLogin(request,googleEnv)));
 app.get('/auth/google/callback',runGoogle(request=>googleCallback(request,googleEnv,googleDependencies)));
 app.get('/auth/google/session',runGoogle(request=>googleSession(request,googleEnv)));
 app.post('/auth/google/logout',runGoogle(request=>googleLogout(request,googleEnv)));
 const auth=(req,res,next)=>req.user?next():res.status(401).json({error:'Silakan masuk untuk menyimpan dan menerbitkan data.'});
 const reviewer=(req,res,next)=>canReviewPlatform(req.user)?next():res.status(403).json({error:'Tindakan ini khusus peninjau PFI atau owner.'});
 const owner=(req,res,next)=>effectiveRole(req.user)==='owner'?next():res.status(403).json({error:'Hanya Owner yang dapat mengelola penghapusan akun dan konten.'});
 const throttle=(bucket,limit,window=900000)=>(req,res,next)=>{const k=bucket+':'+(req.user?.id||req.socket.remoteAddress||'local'),old=attempts.get(k),v=old&&old.until>Date.now()?old:{n:0,until:Date.now()+window};v.n++;attempts.set(k,v);return v.n<=limit?next():res.status(429).json({error:'Terlalu banyak permintaan. Coba lagi beberapa saat nanti.'});};
 function state(u){return u?{account:privateAccount(u),prefs:JSON.parse(u.prefs),groups:db.prepare('SELECT group_id FROM memberships WHERE user_id=?').all(u.id).map(r=>r.group_id),history:db.prepare('SELECT result FROM calculations WHERE user_id=? ORDER BY created DESC LIMIT 100').all(u.id).map(r=>JSON.parse(r.result))}:{account:null};}
 app.get('/health',(req,res)=>{
  const google=googleConfig(googleEnv);
  const required=['accounts','sessions','google_identity_links','google_oauth_transactions','google_sessions'];
  const found=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+required.map(()=>'?').join(',')+')').all(...required).map(row=>row.name));
  const missingTables=required.filter(name=>!found.has(name));
  const schemaReady=missingTables.length===0;
  const ready=schemaReady&&google.configured;
  res.status(ready?200:503).json({status:ready?'ok':'degraded',storage:'sqlite',engine:'Astronomy Engine 2.1.19',authentication:google.configured?'google_direct_configured':google.clientConfigured?'missing_redirect_uri':'missing_configuration',schema:{ready:schemaReady,missingTables}});
 });
 app.get('/session',(req,res)=>res.json(state(req.user)));
 app.get('/deletion/owner',auth,owner,async(req,res,next)=>{try{res.json(await ownerOverview(db,{profileTable:'accounts'}));}catch(error){next(error);}});
 app.delete('/account',auth,async(req,res,next)=>{try{
  requireDeletionConfirmation(req.body,DELETE_CONFIRMATIONS.self);
  const result=await deleteAccount(db,{profileTable:'accounts',userId:req.user.id,storage:null,cascadeInstitutions:true});
  await sendDeletion(req,res,{...result,sessionCleared:true},{clearCookies:true});
 }catch(error){next(error);}});
 app.delete('/users/:id',auth,owner,async(req,res,next)=>{try{
  if(req.params.id===req.user.id)fail(409,'Gunakan penghapusan akun saya untuk akun yang sedang masuk.');
  requireDeletionConfirmation(req.body,DELETE_CONFIRMATIONS.ownerUser);
  const result=await deleteAccount(db,{profileTable:'accounts',userId:req.params.id,storage:null,cascadeInstitutions:false});
  await sendDeletion(req,res,result);
 }catch(error){next(error);}});
 app.delete('/content/:entity/:id',auth,owner,async(req,res,next)=>{try{
  requireDeletionConfirmation(req.body,DELETE_CONFIRMATIONS.ownerContent);
  const existing=req.params.entity==='posts'?db.prepare('SELECT user_id FROM posts WHERE id=?').get(req.params.id):null;
  let auditId='';if(existing&&existing.user_id!==req.user.id){db.exec(POST_AUDIT_SCHEMA);auditId=randomUUID();db.prepare('INSERT INTO post_management_audit(id,post_id,actor_id,author_id,action,reason,outcome,created) VALUES(?,?,?,?,?,?,?,?)').run(auditId,req.params.id,req.user.id,existing.user_id||'','delete','Penghapusan via panel owner dengan konfirmasi HAPUS KONTEN','attempted',iso());}
  try{const result=await deleteContent(db,{profileTable:'accounts',entity:req.params.entity,id:req.params.id,storage:null});if(auditId)db.prepare("UPDATE post_management_audit SET outcome='completed' WHERE id=?").run(auditId);await sendDeletion(req,res,result);}
  catch(error){if(auditId)db.prepare("UPDATE post_management_audit SET outcome='failed' WHERE id=?").run(auditId);throw error;}
 }catch(error){next(error);}});
 app.put('/preferences',auth,(req,res)=>{const p={...JSON.parse(req.user.prefs),...prefs(req.body)};db.prepare('UPDATE accounts SET prefs=? WHERE id=?').run(JSON.stringify(p),req.user.id);res.json({ok:true});});
 app.post('/profile/avatar',auth,express.raw({type:'multipart/form-data',limit:2*1024*1024+65536}),async(req,res)=>{
  const {bytes,mime}=await legacyAvatarUpload(req),updated=iso(),avatarUrl=`/api/avatars/${encodeURIComponent(req.user.id)}`;
  db.prepare(`INSERT INTO profile_avatars(user_id,mime,sha256,original,updated) VALUES(?,?,?,?,?)
   ON CONFLICT(user_id) DO UPDATE SET mime=excluded.mime,sha256=excluded.sha256,original=excluded.original,updated=excluded.updated`)
   .run(req.user.id,mime,sha(bytes),bytes,updated);
  db.prepare('UPDATE accounts SET avatar_url=?,updated=? WHERE id=?').run(avatarUrl,updated,req.user.id);
  res.status(201).json({avatarUrl:`${avatarUrl}?v=${Date.now()}`});
 });
 app.get('/avatars/:id',(req,res)=>{
  const avatar=db.prepare('SELECT mime,original FROM profile_avatars WHERE user_id=?').get(req.params.id);
  if(!avatar)return res.status(404).json({error:'Avatar tidak ditemukan.'});
  res.set('Cache-Control','public, max-age=3600').type(avatar.mime).send(Buffer.from(avatar.original));
 });
 app.put('/profile',auth,(req,res)=>{
  const current=req.user;
  const body=req.body;
  if(!body||typeof body!=='object'||Array.isArray(body))fail(400,'Data profil tidak valid.');
  const field=(key,fallback)=>Object.prototype.hasOwnProperty.call(body,key)?body[key]:fallback;
  const rawName=field('name',current.name),rawOrg=field('org',current.org??''),rawBio=field('bio',current.bio??'');
  const rawAvatar=field('avatarUrl',current.avatar_url??''),rawCover=field('coverTheme',current.cover_theme??'orbit');
  if([rawName,rawOrg,rawBio,rawAvatar,rawCover].some(value=>typeof value!=='string'))fail(400,'Data profil tidak valid.');
  const name=text(rawName,80,2),org=text(rawOrg,120),bio=text(rawBio,360),avatarUrl=rawAvatar.trim(),coverTheme=rawCover.trim()||'orbit';
  const allowedCoverThemes=['orbit','meteors','rings','constellation'];
  if(!allowedCoverThemes.includes(coverTheme))fail(400,'Pilihan sampul profil tidak valid.');
  let safeAvatarUrl='';
  if(avatarUrl){
   if(avatarUrl.startsWith(`/api/avatars/${encodeURIComponent(current.id)}`))safeAvatarUrl=avatarUrl.split('?')[0];
   else{try{const parsed=new URL(avatarUrl);if(parsed.protocol!=='https:')throw new Error();safeAvatarUrl=parsed.href;}catch{fail(400,'Avatar profil tidak valid.');}}
  }
  if(safeAvatarUrl.length>1000)fail(400,'Nama, organisasi, bio, atau avatar tidak sesuai batas karakter.');
  let username=current.username||'';
  if('username' in body){username=typeof body.username==='string'&&body.username.trim()===''?'':normalizeUsername(body.username);if(username===null)fail(400,'Username harus 3–30 karakter dengan huruf kecil, angka, atau tanda hubung.');}
  let whatsapp=current.whatsapp||'';
  if('whatsapp' in body){whatsapp=normalizeWhatsApp(body.whatsapp);if(whatsapp===null)fail(400,'Nomor WhatsApp tidak valid. Gunakan 7–15 digit dengan format internasional.');}
  const complete=body.completeOnboarding===true;
  if(complete&&(!username||!whatsapp))fail(400,'Nama, username, dan nomor WhatsApp wajib diisi untuk menyelesaikan onboarding.');
  const onboardingRequired=complete?0:Boolean(current.onboarding_required)?1:0;
  try{db.prepare('UPDATE accounts SET name=?,org=?,bio=?,avatar_url=?,cover_theme=?,username=?,whatsapp=?,onboarding_required=?,updated=? WHERE id=?').run(name,org,bio,safeAvatarUrl,coverTheme,username,whatsapp,onboardingRequired,iso(),current.id);}catch(e){if(/UNIQUE constraint failed:\s*accounts\.username|accounts_username_unique/i.test(String(e?.message||e)))fail(409,'Username sudah digunakan. Pilih username lain.');throw e;}
  res.json(privateAccount(db.prepare('SELECT * FROM accounts WHERE id=?').get(current.id)));
 });
 app.post('/hisab',auth,throttle('hisab',120,60000),(req,res)=>{const l=SITES.find(s=>s.id===req.body.site);if(!l)fail(400,'Lokasi tidak dikenal.');const start=text(req.body.start,10,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||start<'1900-01-01'||start>'2099-12-31')fail(400,'Tanggal di luar rentang.');const d=localTime(start,'12:00',l);if(Number.isNaN(+d))fail(400,'Tanggal tidak valid.');const h=hijri(d,l);if(h.day!==1)fail(400,'Pilih hari pertama bulan Hijriah.');const r=calculateHisab({start,...h},l,choice(req.body.method,['mabims','geometri']));r.engine='Astronomy Engine 2.1.19';if(req.user)db.prepare('INSERT INTO calculations VALUES(?,?,?,?)').run(r.id,req.user.id,JSON.stringify(r),r.created);res.json(r);});
 const postView=(p,u,options)=>legacyPostView(db,p,u,options);
 const postViews=(posts,u)=>legacyPostViews(db,posts,u);
 app.get('/rukyat-map',(req,res)=>res.json(db.prepare("SELECT * FROM posts WHERE type='rukyat' AND status='verified' AND COALESCE(group_id,'')='' ORDER BY created DESC LIMIT 500").all().map(p=>postView(p,null))));
 app.get('/institution-applications',auth,(req,res)=>{
  if(canReviewPlatform(req.user)){
   const rows=db.prepare(`SELECT a.*,u.name AS applicant_name,u.email AS applicant_email
    FROM institution_applications a JOIN accounts u ON u.id=a.applicant_user_id
    WHERE a.status IN ('pending','revision') ORDER BY a.updated ASC LIMIT 100`).all();
   return res.json({applications:rows});
  }
  const application=db.prepare('SELECT * FROM institution_applications WHERE applicant_user_id=?').get(req.user.id);
  res.json({application:application||null});
 });
 app.post('/institution-applications',auth,(req,res)=>{
  const application=normalizeInstitutionApplication(req.body);
  if(!application)fail(400,'Data lembaga tidak lengkap atau tidak valid. Periksa kembali setiap kolom.');
  const existing=db.prepare('SELECT id,status FROM institution_applications WHERE applicant_user_id=?').get(req.user.id);
  if(existing&&existing.status!=='revision')fail(409,existing.status==='approved'?'Lembaga Anda telah disetujui. Hubungi PFI untuk perubahan data.':'Pengajuan lembaga Anda sedang diproses atau telah ditutup.');
  const duplicate=db.prepare('SELECT id FROM partner_institutions WHERE lower(name)=lower(?)').get(application.institution);
  if(duplicate)fail(409,'Nama lembaga ini sudah tercatat sebagai mitra PFI.');
  const now=iso();
  if(existing){
   db.prepare(`UPDATE institution_applications SET institution_name=?,institution_type=?,region=?,representative_name=?,representative_position=?,official_contact=?,website=?,purpose=?,status='pending',review_note='',reviewed_by=NULL,reviewed_at=NULL,updated=? WHERE id=? AND applicant_user_id=? AND status='revision'`).run(application.institution,application.type,application.region,application.representative,application.position,application.contact,application.website,application.purpose,now,existing.id,req.user.id);
   return res.json({id:existing.id,status:'pending',resubmitted:true});
  }
  const id=randomUUID();
  db.prepare(`INSERT INTO institution_applications
   (id,applicant_user_id,institution_name,institution_type,region,representative_name,representative_position,official_contact,website,purpose,status,created,updated)
   VALUES (?,?,?,?,?,?,?,?,?,?,'pending',?,?)`).run(id,req.user.id,application.institution,application.type,application.region,application.representative,application.position,application.contact,application.website,application.purpose,now,now);
  res.status(201).json({id,status:'pending'});
 });
 app.post('/institution-applications/:id/review',auth,async(req,res)=>{
  if(!canReviewPlatform(req.user))fail(403,'Khusus Tim Validasi PFI atau owner.');
  const application=db.prepare('SELECT * FROM institution_applications WHERE id=?').get(req.params.id);
  if(!application)fail(404,'Pengajuan lembaga tidak ditemukan.');
  if(application.applicant_user_id===req.user.id)fail(403,'Petugas tidak boleh memeriksa pengajuannya sendiri.');
  if(!['pending','revision'].includes(application.status))fail(409,'Pengajuan ini tidak sedang menunggu pemeriksaan.');
  const decision=req.body?.decision,note=typeof req.body?.note==='string'?req.body.note.trim():'';
  if(!['approved','revision','rejected'].includes(decision)||note.length<8||note.length>1000)fail(400,'Keputusan dan catatan pemeriksaan tidak valid.');
  if(decision==='approved'&&db.prepare('SELECT id FROM partner_institutions WHERE lower(name)=lower(?)').get(application.institution_name))fail(409,'Nama lembaga sudah tercatat sebagai mitra.');
  const now=iso();
  db.exec('BEGIN');
  try{
   db.prepare(`UPDATE institution_applications SET status=?,review_note=?,reviewed_by=?,reviewed_at=?,updated=? WHERE id=? AND status IN ('pending','revision')`).run(decision,note,req.user.id,now,now,application.id);
   db.prepare('INSERT INTO institution_application_reviews (id,application_id,reviewer_user_id,decision,note,created) VALUES (?,?,?,?,?,?)').run(randomUUID(),application.id,req.user.id,decision,note,now);
   if(decision==='approved'){
    const partnerId=randomUUID();
    db.prepare(`INSERT INTO partner_institutions (id,application_id,name,institution_type,region,official_contact,website,status,coordinator_user_id,created,updated) VALUES (?,?,?,?,?,?,?,'active',?,?,?)`).run(partnerId,application.id,application.institution_name,application.institution_type,application.region,application.official_contact,application.website,application.applicant_user_id,now,now);
    db.prepare(`INSERT OR IGNORE INTO institution_pages (institution_id,slug,display_name,tagline,description,website,cover_url,avatar_url,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(partnerId,institutionPageSlug(application.institution_name,partnerId),application.institution_name,'','',application.website,'','',now,now);
    db.prepare(`INSERT INTO institution_page_managers (institution_id,user_id,permissions,created,updated) VALUES (?,?,?,?,?)`).run(partnerId,application.applicant_user_id,JSON.stringify(ALL_PAGE_PERMISSIONS),now,now);
   }
   db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
  res.json({ok:true,status:decision});
 });
 app.get('/institution-pages',async(req,res)=>{res.json({pages:await listInstitutionPages(falaq)});});
 app.get('/institution-pages/publishable',auth,async(req,res)=>res.json({pages:await listPublishableInstitutionPages(falaq,req.user)}));
 app.get('/institution-owner',async(req,res)=>{res.json(await institutionOwnerDashboard(falaq,req.user,{profileTable:'accounts'}));});
 app.get('/institution-pages/:slug/manage',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});
  if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  const access=await requirePageAccess(falaq,req.user,page.institution_id);
  const comments=access.owner||access.permissions.includes('comments')?await listInstitutionComments(falaq,page.institution_id,{profileTable:'accounts'}):undefined;
  res.json({page:institutionPageView(page),owner:access.owner,permissions:access.permissions,...(comments?{comments}:{}),...(access.owner?{managers:await listInstitutionManagers(falaq,req.user,page.slug,{profileTable:'accounts'}),accounts:await listInstitutionOwnerAccounts(falaq,req.user,{profileTable:'accounts'})}:{})});
 });
 app.get('/institution-pages/:slug/posts',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug);if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  const result=await listInstitutionPagePosts(falaq,page.institution_id,{limit:req.query.limit||50,before:req.query.before||''});
  res.json({page:institutionPageView(page),posts:postViews(result.rows,req.user),nextCursor:result.nextCursor});
 });
 app.post('/institution-pages/:slug/posts',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  const post=await createInstitutionPost(falaq,req.user,page.slug,req.body,{publicGroup:''});
  res.status(201).json(postView(post,req.user));
 });
 app.put('/institution-pages/:slug/posts/:postId',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  const post=await updateInstitutionPost(falaq,req.user,page.slug,req.params.postId,req.body);res.json(postView(post,req.user));
 });
 app.delete('/institution-pages/:slug/posts/:postId',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  res.json(await deleteInstitutionPost(falaq,req.user,page.slug,req.params.postId));
 });
 app.get('/institution-pages/:slug/comments',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  const access=await requirePageAccess(falaq,req.user,page.institution_id);requirePagePermission(access,'comments');
  res.json({comments:await listInstitutionComments(falaq,page.institution_id,{profileTable:'accounts'})});
 });
 app.delete('/institution-pages/:slug/comments/:commentId',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  res.json(await deleteInstitutionComment(falaq,req.user,page.slug,req.params.commentId));
 });
 app.get('/institution-pages/:slug/managers',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  res.json({managers:await listInstitutionManagers(falaq,req.user,page.slug,{profileTable:'accounts'})});
 });
 app.put('/institution-pages/:slug/managers/:userId',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  res.json({manager:await setInstitutionManager(falaq,req.user,page.slug,req.params.userId,req.body,{profileTable:'accounts'})});
 });
 app.delete('/institution-pages/:slug/managers/:userId',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug,{publicOnly:false});if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  res.json(await removeInstitutionManager(falaq,req.user,page.slug,req.params.userId));
 });
 app.get('/institution-pages/:slug',async(req,res)=>{
  const page=await findInstitutionPage(falaq,req.params.slug);if(!page)fail(404,'Fanpage lembaga tidak ditemukan.');
  const result=await listInstitutionPagePosts(falaq,page.institution_id,{limit:req.query.limit||50,before:req.query.before||''});
  res.json({page:institutionPageView(page),posts:postViews(result.rows,req.user),nextCursor:result.nextCursor});
 });
 app.put('/institution-pages/:slug',async(req,res)=>{
  const page=await updateInstitutionPage(falaq,req.user,req.params.slug,req.body);res.json({page:institutionPageView(page)});
 });
 app.get('/notifications',auth,(req,res)=>{
  const comments=db.prepare(`SELECT c.id,c.created,p.id AS post_id,p.title,u.name AS actor FROM comments c JOIN posts p ON p.id=c.post_id JOIN accounts u ON u.id=c.user_id WHERE p.user_id=? AND c.user_id!=? ORDER BY c.created DESC LIMIT 25`).all(req.user.id,req.user.id);
  const likes=db.prepare(`SELECT l.post_id,l.user_id,l.created,p.title,u.name AS actor FROM likes l JOIN posts p ON p.id=l.post_id JOIN accounts u ON u.id=l.user_id WHERE p.user_id=? AND l.user_id!=? ORDER BY l.created DESC LIMIT 25`).all(req.user.id,req.user.id);
  const reviews=db.prepare(`SELECT r.id,r.created,r.decision,r.entity_id AS post_id,p.title FROM reviews r JOIN posts p ON p.id=r.entity_id WHERE r.entity='posts' AND p.user_id=? ORDER BY r.created DESC LIMIT 25`).all(req.user.id);
  const activities=db.prepare(`SELECT id,title,details FROM posts WHERE COALESCE(group_id,'')='' AND json_valid(details) AND json_extract(details,'$.publicationKind')='agenda' AND json_extract(details,'$.eventAt')>=? AND json_extract(details,'$.eventAt')<=? ORDER BY json_extract(details,'$.eventAt') LIMIT 12`).all(iso(),new Date(Date.now()+7*86400000).toISOString());
  const notices=db.prepare(`SELECT p.id,p.title,p.created,f.slug,f.display_name AS institution FROM posts p JOIN institution_page_posts ipp ON ipp.post_id=p.id JOIN institution_pages f ON f.institution_id=ipp.institution_id JOIN partner_institutions partner ON partner.id=f.institution_id WHERE partner.status='active' AND COALESCE(p.group_id,'')='' AND json_valid(p.details) AND json_extract(p.details,'$.publicationKind')='pengumuman' AND p.created>=? ORDER BY p.created DESC LIMIT 12`).all(new Date(Date.now()-7*86400000).toISOString());
  res.json([
    ...comments.map(row=>({id:`comment-${row.id}`,kind:'comment',title:row.title,actor:row.actor,date:row.created,path:`komunitas/${row.post_id}`})),
    ...likes.map(row=>({id:`like-${row.post_id}-${row.user_id}`,kind:'like',title:row.title,actor:row.actor,date:row.created,path:`komunitas/${row.post_id}`})),
    ...reviews.map(row=>({id:`review-${row.id}`,kind:'review',title:row.title,decision:row.decision,date:row.created,path:`komunitas/${row.post_id}`})),
    ...activities.map(row=>({id:`event-${row.id}`,kind:'event',title:row.title,date:JSON.parse(row.details).eventAt,path:`komunitas/${row.id}`})),
    ...notices.map(row=>({id:`notice-${row.id}`,kind:'institution',title:row.title,actor:row.institution,date:row.created,path:`lembaga/${row.slug}/${row.id}`})),
  ].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,50));
 });
 app.get('/community-events',(req,res)=>{
  const limit=Math.min(50,Math.max(1,Number(req.query.limit)||20));
  const before=String(req.query.before||'');
  if(before&&!/^[a-zA-Z0-9_-]{1,80}$/.test(before))fail(400,'Cursor kegiatan tidak valid.');
  const condition="COALESCE(group_id,'')='' AND json_valid(details) AND json_extract(details,'$.publicationKind')='agenda'";
  const cursor=before?db.prepare(`SELECT id,created FROM posts WHERE id=? AND ${condition}`).get(before):null;
  if(before&&!cursor)fail(400,'Cursor kegiatan tidak valid.');
  const rows=cursor?db.prepare(`SELECT * FROM posts WHERE ${condition} AND (created<? OR (created=? AND id<?)) ORDER BY created DESC,id DESC LIMIT ?`).all(cursor.created,cursor.created,cursor.id,limit+1):db.prepare(`SELECT * FROM posts WHERE ${condition} ORDER BY created DESC,id DESC LIMIT ?`).all(limit+1);
  const selected=rows.slice(0,limit);
  res.json({events:postViews(selected,null),nextCursor:rows.length>limit?selected.at(-1).id:null});
 });
 app.get('/community-events/organizers',auth,(req,res)=>{
  const allowed=canManagePlatform(req.user)?Object.keys(groups):db.prepare('SELECT group_id FROM group_coordinators WHERE user_id=?').all(req.user.id).map(row=>row.group_id);
  res.json(allowed.filter(id=>groups[id]).map(id=>({id,name:groups[id].name})));
 });
 app.get('/posts',(req,res)=>{
  const u=req.user;let rows;
  if(u&&canReviewPlatform(u))rows=db.prepare('SELECT * FROM posts ORDER BY created DESC LIMIT 100').all();
  else if(u)rows=db.prepare(`SELECT * FROM posts p WHERE
   (p.group_id IS NULL OR p.group_id='' OR EXISTS(SELECT 1 FROM memberships m WHERE m.group_id=p.group_id AND m.user_id=?))
   AND (p.type!='rukyat' OR p.status='verified' OR p.user_id=?) ORDER BY p.created DESC LIMIT 100`).all(u.id,u.id);
  else rows=db.prepare("SELECT * FROM posts p WHERE COALESCE(p.group_id,'')='' AND (p.type!='rukyat' OR p.status='verified') ORDER BY p.created DESC LIMIT 100").all();
  res.json(postViews(rows,u));
 });
 app.get('/photos/:id',(req,res)=>{
  const ph=db.prepare(`SELECT ph.mime,ph.original,p.user_id,p.status,p.type,p.group_id
   FROM photos ph JOIN posts p ON p.id=ph.post_id WHERE ph.id=?`).get(req.params.id);
  if(!ph)fail(404,'Foto tidak ditemukan.');
  if(!canAccessLegacyPost(db,ph,req.user))return res.status(req.user?403:401).json({error:'Foto atau laporan ini tidak dapat diakses.'});
  const isPublic=ph.status==='verified'&&!ph.group_id;
  res.set('Cache-Control',isPublic?'public, max-age=86400':'private, no-store').type(ph.mime).send(Buffer.from(ph.original));
 });
 app.get('/editorial-posts',(req,res)=>{
  const rows=db.prepare(`SELECT p.* FROM posts p LEFT JOIN accounts a ON a.id=p.user_id
    WHERE COALESCE(p.group_id,'')='' AND (
      (json_valid(p.details) AND json_extract(p.details,'$.publicationKind')='redaksi'
        AND (COALESCE(a.is_owner,0)=1 OR a.role='owner'))
      OR (p.id='panduan-pengamat' AND p.user_id IS NULL AND p.author='Redaksi PFI')
    ) ORDER BY p.created DESC,p.id DESC LIMIT 24`).all();
  res.json(postViews(rows,null));
 });
 app.post('/posts',auth,throttle('post',18), (req,res)=>{const b=req.body,type=choice(b.type,['rukyat','diskusi','tanya']),title=text(b.title,130,3),body=text(b.body,4000,3),city=text(b.city,100,2),id=randomUUID(),details={};let buf,mime;if(b.publicationKind==='redaksi'&&(effectiveRole(req.user)!=='owner'||b.group||b.groupId))fail(403,'Hanya Developers PFI dapat menerbitkan redaksi publik.');if(b.publicationKind!==undefined&&!(type==='diskusi'&&['penelitian','artikel','observasi','agenda','redaksi'].includes(b.publicationKind)))fail(400,'Jenis publikasi tidak valid.');if(b.publicationKind)details.publicationKind=b.publicationKind;if(b.category!==undefined&&!validCommunityCategory(b.category))fail(400,'Kategori bidang ilmu tidak valid.');if(b.category)details.category=b.category;if(type==='rukyat'){
  details.lat=finite(b.lat,-90,90);details.lon=finite(b.lon,-180,180);details.instrument=text(b.instrument,180,2);details.weather=text(b.weather,100,2);details.result=choice(b.result,['Terlihat','Tidak terlihat']);const obs=new Date(b.observedAt);if(!Number.isFinite(+obs)||+obs>Date.now()+60000||+obs<0)fail(400,'Waktu pengamatan harus valid dan tidak di masa depan.');details.observedAt=obs.toISOString();details.offset=choice(b.offset,[7,8,9]);if(typeof b.photo!=='string'||b.photo.length>4300000)fail(400,'Unggah foto asli JPEG, PNG, atau WebP, maksimal 3 MB.');const m=b.photo.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);if(!m)fail(400,'Format foto tidak didukung.');mime='image/'+m[1];buf=Buffer.from(m[2],'base64');const valid=m[1]==='jpeg'?buf.subarray(0,3).equals(Buffer.from([255,216,255])):m[1]==='png'?buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP';if(!valid||buf.length>3*1024*1024)fail(400,'Berkas foto tidak valid atau terlalu besar.');
 }if(b.publicationKind==='agenda'){
  const event=normalizeCommunityEvent(b.details);
  if(!event||b.group||b.groupId)fail(400,'Data kegiatan publik tidak valid.');
  const group=groups[event.organizerGroup];if(!group)fail(404,'Kelompok penyelenggara tidak ditemukan.');
  const coordinator=db.prepare('SELECT 1 FROM group_coordinators WHERE group_id=? AND user_id=?').get(event.organizerGroup,req.user.id);
  if(!coordinator&&!canManagePlatform(req.user))fail(403,'Hanya koordinator kelompok atau pengelola platform yang dapat menerbitkan kegiatan.');
  Object.assign(details,event);
 }if(b.publicationKind==='observasi'){
  const observation=normalizeGeneralObservation(b.details);
  if(!observation)fail(400,'Data observasi astronomi tidak valid.');
  Object.assign(details,observation);
  if(b.photo){
    if(typeof b.photo!=='string'||b.photo.length>4300000)fail(400,'Foto maksimal 3 MB.');
    const match=b.photo.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if(!match)fail(400,'Format foto tidak didukung.');
    mime='image/'+match[1];buf=Buffer.from(match[2],'base64');
    const valid=match[1]==='jpeg'?buf.subarray(0,3).equals(Buffer.from([255,216,255])):match[1]==='png'?buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP';
    if(!valid||buf.length>3*1024*1024)fail(400,'Berkas foto tidak valid atau terlalu besar.');
  }
 }const group=b.group?choice(b.group,Object.keys(groups)):'';if(group){const member=db.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').get(group,req.user.id);if(!member&&!canManagePlatform(req.user))fail(403,'Anda bukan anggota kelompok ini.');}db.exec('BEGIN');try{db.prepare('INSERT INTO posts(id,user_id,author,type,title,body,city,details,group_id,status,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,req.user.id,req.user.name,type,title,body,city,JSON.stringify(details),group,type==='rukyat'?'pending':'',iso());if(buf)db.prepare('INSERT INTO photos VALUES(?,?,?,?,?)').run(randomUUID(),id,mime,sha(buf),buf);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}res.status(201).json(postView(db.prepare('SELECT * FROM posts WHERE id=?').get(id),req.user));});
 const findPost=(req,res,next)=>{
  const post=db.prepare('SELECT * FROM posts WHERE id=?').get(req.params.id);
  if(!post)return res.status(404).json({error:'Postingan tidak ditemukan.'});
  if(!canAccessLegacyPost(db,post,req.user))return res.status(req.user?403:401).json({error:'Postingan tidak dapat diakses.'});
  req.post=post;next();
 };
 app.get('/post-management/audit',auth,owner,(req,res)=>{
  db.exec(POST_AUDIT_SCHEMA);
  res.json(db.prepare('SELECT post_id,actor_id,author_id,action,reason,outcome,created FROM post_management_audit ORDER BY created DESC LIMIT 100').all());
 });
 app.get('/posts/:id',findPost,(req,res)=>{
  const page=db.prepare('SELECT f.slug,f.display_name AS name FROM institution_page_posts ipp JOIN institution_pages f ON f.institution_id=ipp.institution_id WHERE ipp.post_id=?').get(req.post.id);
  res.json({...postView(req.post,req.user,{includeAllComments:req.query.comments==='all'}),...(page?{institution:page}:{})});
 });
 app.put('/posts/:id',auth,(req,res)=>{
  const post=db.prepare('SELECT * FROM posts WHERE id=?').get(req.params.id);
  const institution=post?db.prepare('SELECT 1 FROM institution_page_posts WHERE post_id=?').get(post.id):null;
  const access=authorizePostChange(post,req.user,{institution:Boolean(institution)});
  const edit=normalizePostEdit(post,req.body,{owner:access.owner});
  if(edit.title===post.title&&edit.body===post.body&&edit.details===post.details)fail(400,'Tidak ada perubahan pada kiriman.');
  db.exec('BEGIN');try{
    db.prepare('UPDATE posts SET title=?,body=?,details=?,status=?,review_note=? WHERE id=?').run(edit.title,edit.body,edit.details,edit.status,edit.reviewNote,post.id);
    if(access.otherUser){db.exec(POST_AUDIT_SCHEMA);db.prepare('INSERT INTO post_management_audit(id,post_id,actor_id,author_id,action,reason,outcome,created) VALUES(?,?,?,?,?,?,?,?)').run(randomUUID(),post.id,req.user.id,post.user_id||'','edit',OWNER_AUDIT_REASON,'completed',iso());}
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
  res.json(postView(db.prepare('SELECT * FROM posts WHERE id=?').get(post.id),req.user));
 });
 app.delete('/posts/:id',auth,async(req,res,next)=>{try{
  const post=db.prepare('SELECT * FROM posts WHERE id=?').get(req.params.id);
  const institution=post?db.prepare('SELECT 1 FROM institution_page_posts WHERE post_id=?').get(post.id):null;
  const access=authorizePostChange(post,req.user,{institution:Boolean(institution)});
  if(req.body?.confirmation!=='HAPUS KIRIMAN')fail(400,'Ketik HAPUS KIRIMAN untuk mengonfirmasi penghapusan.');
  let auditId='';if(access.otherUser){db.exec(POST_AUDIT_SCHEMA);auditId=randomUUID();db.prepare('INSERT INTO post_management_audit(id,post_id,actor_id,author_id,action,reason,outcome,created) VALUES(?,?,?,?,?,?,?,?)').run(auditId,post.id,req.user.id,post.user_id||'','delete',OWNER_AUDIT_REASON,'attempted',iso());}
  try{const result=await deleteContent(db,{profileTable:'accounts',entity:'posts',id:post.id,storage:null});if(auditId)db.prepare("UPDATE post_management_audit SET outcome='completed' WHERE id=?").run(auditId);await sendDeletion(req,res,result);}
  catch(error){if(auditId)db.prepare("UPDATE post_management_audit SET outcome='failed' WHERE id=?").run(auditId);throw error;}
 }catch(error){next(error);}});

 app.post('/posts/:id/like',auth,findPost,(req,res)=>{if(req.body.liked===true)db.prepare('INSERT OR IGNORE INTO likes VALUES(?,?)').run(req.params.id,req.user.id);else db.prepare('DELETE FROM likes WHERE post_id=? AND user_id=?').run(req.params.id,req.user.id);res.json(postView(req.post,req.user));});
 app.post('/posts/:id/comments',auth,throttle('comment',60),findPost,(req,res)=>{const value=text(req.body.text,1400,1);db.prepare('INSERT INTO comments VALUES(?,?,?,?,?)').run(randomUUID(),req.post.id,req.user.id,value,iso());res.status(201).json(postView(req.post,req.user));});
 app.post('/groups/:id',auth,(req,res)=>{const id=choice(req.params.id,Object.keys(groups));if(req.body.join===true)db.prepare('INSERT OR IGNORE INTO memberships VALUES(?,?)').run(id,req.user.id);else{db.exec('BEGIN');try{db.prepare('DELETE FROM memberships WHERE group_id=? AND user_id=?').run(id,req.user.id);db.prepare('DELETE FROM group_coordinators WHERE group_id=? AND user_id=?').run(id,req.user.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}res.json({groups:db.prepare('SELECT group_id FROM memberships WHERE user_id=?').all(req.user.id).map(r=>r.group_id)});});
 app.post('/verification',auth,throttle('verify',4,3600000),(req,res)=>{if(effectiveRole(req.user)==='owner'||['verified','pending'].includes(req.user.verification))fail(409,'Permohonan sudah diajukan atau disetujui.');db.prepare("UPDATE accounts SET verification='pending',evidence=?,review_note='' WHERE id=?").run(text(req.body.evidence,1000,20),req.user.id);res.json({status:'pending'});});
 app.put('/posts/:id/research',auth,(req,res)=>{
  const post=db.prepare('SELECT * FROM posts WHERE id=?').get(req.params.id);
  let details={};try{details=JSON.parse(post?.details||'{}');}catch{}
  if(!post||post.user_id!==req.user.id||post.type!=='diskusi'||details.publicationKind!=='penelitian')fail(403,'Hanya penulis yang dapat memperbaiki penelitian.');
  if(!['','revision'].includes(post.status))fail(409,'Penelitian sedang ditelaah atau sudah ditelaah.');
  const title=text(req.body?.title,120,3),body=text(req.body?.body,4000,3);
  if(!validCommunityCategory(req.body?.category))fail(400,'Kategori penelitian tidak valid.');
  details.category=req.body.category;
  const result=db.prepare('UPDATE posts SET title=?,body=?,details=? WHERE id=? AND status=?').run(title,body,JSON.stringify(details),post.id,post.status);
  if(!result.changes)fail(409,'Status penelitian berubah. Muat ulang halaman.');
  res.json(postView({...post,title,body,details:JSON.stringify(details)},req.user));
 });
 app.post('/posts/:id/research-review',auth,(req,res)=>{
  const post=db.prepare('SELECT * FROM posts WHERE id=?').get(req.params.id);
  let details={};try{details=JSON.parse(post?.details||'{}');}catch{}
  if(!post||post.user_id!==req.user.id||post.group_id||post.type!=='diskusi'||details.publicationKind!=='penelitian')fail(403,'Hanya penulis penelitian publik dapat mengajukan penelaahan.');
  if(!['','revision'].includes(post.status))fail(409,'Penelitian ini sudah diajukan atau ditelaah.');
  const result=db.prepare("UPDATE posts SET status='pending',review_note='' WHERE id=? AND status=?").run(post.id,post.status);
  if(!result.changes)fail(409,'Status penelitian berubah. Muat ulang halaman.');
  res.json(postView({...post,status:'pending',review_note:''},req.user));
 });
 app.get('/moderation',auth,reviewer,(req,res)=>res.json({accounts:db.prepare("SELECT id,name,org,evidence FROM accounts WHERE verification='pending'").all(),posts:db.prepare("SELECT * FROM posts WHERE status='pending' AND (type='rukyat' OR (type='diskusi' AND COALESCE(group_id,'')='' AND json_valid(details) AND json_extract(details,'$.publicationKind')='penelitian'))").all().map(p=>postView(p,req.user))}));
 app.post('/moderation/:entity/:id',auth,reviewer,(req,res)=>{const entity=choice(req.params.entity,['accounts','posts']),id=req.params.id,decision=choice(req.body.decision,['verified','revision']),note=text(req.body.note,1000,8),table=entity==='accounts'?'accounts':'posts',col=entity==='accounts'?'verification':'status',item=db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id);if(!item||item[col]!=='pending')fail(409,'Pengajuan tidak lagi menunggu tinjauan.');if(entity==='posts'){let details={};try{details=JSON.parse(item.details||'{}');}catch{}if(item.type!=='rukyat'&&!(item.type==='diskusi'&&!item.group_id&&details.publicationKind==='penelitian'))fail(400,'Jenis kiriman tidak dapat ditelaah.');}if((entity==='accounts'?id:item.user_id)===req.user.id)fail(403,'Peninjau tidak dapat menyetujui pengajuannya sendiri.');db.exec('BEGIN');try{db.prepare(`UPDATE ${table} SET ${col}=?,review_note=? WHERE id=?`).run(decision,note,id);db.prepare('INSERT INTO reviews VALUES(?,?,?,?,?,?,?)').run(randomUUID(),req.user.id,entity,id,decision,note,iso());db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}res.json({ok:true});});
 app.get('/groups',(req,res)=>res.json(Object.entries(groups).map(([id,g])=>({id,...g,members:db.prepare('SELECT COUNT(*) AS n FROM memberships WHERE group_id=?').get(id).n}))));
app.get('/groups/:id/members',auth,(req,res)=>{
 const id=choice(req.params.id,Object.keys(groups));
 const member=db.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').get(id,req.user.id);
 if(!member&&!canReviewPlatform(req.user))return res.status(403).json({error:'Anda bukan anggota kelompok ini.'});
 const coord=db.prepare('SELECT user_id FROM group_coordinators WHERE group_id=?').get(id);
 const rows=db.prepare("SELECT a.id,a.name,a.org,CASE WHEN a.is_owner=1 THEN 'owner' ELSE a.role END AS role,a.verification FROM memberships m JOIN accounts a ON a.id=m.user_id WHERE m.group_id=? ORDER BY a.name").all(id);
 res.json({group:id,...groups[id],coordinator:coord?coord.user_id:null,members:rows.map(r=>({...account(r),isCoordinator:coord?coord.user_id===r.id:false}))});
});
app.get('/groups/:id/posts',auth,(req,res)=>{
 const id=choice(req.params.id,Object.keys(groups));
 const member=db.prepare('SELECT 1 AS yes FROM memberships WHERE group_id=? AND user_id=?').get(id,req.user.id);
 if(!member&&!canReviewPlatform(req.user))return res.status(403).json({error:'Anda bukan anggota kelompok ini.'});
 res.json(db.prepare('SELECT * FROM posts WHERE group_id=? ORDER BY created DESC LIMIT 100').all(id).map(p=>postView(p,req.user)));
});
app.post('/groups/:id/coordinator',auth,(req,res)=>{const id=choice(req.params.id,Object.keys(groups));const isMember=db.prepare('SELECT 1 FROM memberships WHERE group_id=? AND user_id=?').get(id,req.user.id);if(!isMember)fail(403,'Anda belum bergabung dengan kelompok ini.');const existing=db.prepare('SELECT 1 FROM group_coordinators WHERE group_id=?').get(id);if(existing&&existing.user_id!==req.user.id)fail(403,'Kolompok ini sudah memiliki koordinator.');db.prepare('INSERT OR REPLACE INTO group_coordinators VALUES(?,?)').run(id,req.user.id);res.json({ok:true,group:id,coordinator:req.user.id});});
app.get('/agendas',auth,(req,res)=>{const myGroups=db.prepare('SELECT group_id FROM memberships WHERE user_id=?').all(req.user.id).map(r=>r.group_id);if(myGroups.length===0)return res.json([]);const placeholders=myGroups.map(()=>'?').join(',');const rows=db.prepare(`SELECT a.*,u.name AS creator_name FROM agendas a JOIN accounts u ON u.id=a.created_by WHERE a.group_id IN (${placeholders}) ORDER BY a.date ASC`).all(...myGroups);res.json(rows.map(r=>({id:r.id,group:r.group_id,groupName:groups[r.group_id]?.name||r.group_id,title:r.title,body:r.body,date:r.date,location:r.location,createdBy:r.created_by,creatorName:r.creator_name,created:r.created})));});
app.get('/agendas/:id',auth,(req,res)=>{const a=db.prepare('SELECT a.*,u.name AS creator_name FROM agendas a JOIN accounts u ON u.id=a.created_by WHERE a.id=?').get(req.params.id);if(!a)fail(404,'Agenda tidak ditemukan.');const isMember=db.prepare('SELECT 1 FROM memberships WHERE group_id=? AND user_id=?').get(a.group_id,req.user.id);if(!isMember)fail(403,'Anda bukan anggota kelompok ini.');res.json({id:a.id,group:a.group_id,groupName:groups[a.group_id]?.name||a.group_id,title:a.title,body:a.body,date:a.date,location:a.location,createdBy:a.created_by,creatorName:a.creator_name,created:a.created});});
app.post('/agendas',auth,(req,res)=>{const{group:groupId,title,body,date,location}=req.body;const gid=choice(groupId,Object.keys(groups));const t=text(title,130,3);const b=text(body,1000,3);const loc=text(location,100,0);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'1900-01-01'||date>'2099-12-31')fail(400,'Tanggal tidak valid.');const isMember=db.prepare('SELECT 1 FROM memberships WHERE group_id=? AND user_id=?').get(gid,req.user.id);if(!isMember)fail(403,'Anda bukan anggota kelompok ini.');const isCoord=db.prepare('SELECT 1 FROM group_coordinators WHERE group_id=? AND user_id=?').get(gid,req.user.id);if(!isCoord)fail(403,'Hanya koordinator yang dapat membuat agenda.');const id=randomUUID();db.prepare('INSERT INTO agendas VALUES(?,?,?,?,?,?,?,?)').run(id,gid,t,b,date,loc,req.user.id,iso());res.status(201).json({id,group:gid,title:t,body:b,date,location:loc,createdBy:req.user.id,creatorName:req.user.name,created:iso()});});
 app.delete('/agendas/:id',auth,(req,res)=>{const a=db.prepare('SELECT * FROM agendas WHERE id=?').get(req.params.id);if(!a)fail(404,'Agenda tidak ditemukan.');const isMember=db.prepare('SELECT 1 FROM memberships WHERE group_id=? AND user_id=?').get(a.group_id,req.user.id);const isCoord=db.prepare('SELECT 1 FROM group_coordinators WHERE group_id=? AND user_id=?').get(a.group_id,req.user.id);if(!isMember||!isCoord||a.created_by!==req.user.id)fail(403,'Hanya koordinator pembuat agenda yang masih menjadi anggota dapat menghapusnya.');db.prepare('DELETE FROM agendas WHERE id=?').run(req.params.id);res.json({ok:true});});
app.use((req,res)=>res.status(404).json({error:'Layanan tidak ditemukan.'}));app.use((err,req,res,next)=>{if(res.headersSent)return next(err);const code=err.status||500;if(code===500)console.error('PFI API error:',err.message);const deletion=err instanceof DeletionError;res.status(code).json({error:code===500?'Layanan belum dapat menyelesaikan permintaan.':code===413?'Ukuran unggahan terlalu besar.':err.type==='entity.parse.failed'?'Data tidak valid.':err.message,...(deletion?{code:err.code,...err.details}:{})});});return app;
}
