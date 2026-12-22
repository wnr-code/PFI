import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createGoogleTransaction, verifyGoogleIdToken } from '../worker/google-identity.js';

test('Google transaction uses distinct random state and nonce, PKCE S256, and fixed callback path', async () => {
 const options={clientId:'example.apps.googleusercontent.com',redirectUri:'https://pfi.cgs.my.id/api/auth/google/callback'};
 const a=await createGoogleTransaction(options),b=await createGoogleTransaction(options);
 assert.notEqual(a.state,b.state);assert.notEqual(a.nonce,b.nonce);assert.notEqual(a.verifier,b.verifier);
 assert.notEqual(a.state,a.nonce);assert.notEqual(a.state,a.verifier);
 const u=new URL(a.authorizationUrl);assert.equal(u.origin,'https://accounts.google.com');
 assert.equal(u.searchParams.get('redirect_uri'),options.redirectUri);assert.equal(u.searchParams.get('state'),a.state);
 assert.equal(u.searchParams.get('nonce'),a.nonce);assert.equal(u.searchParams.get('scope'),'openid email profile');
 assert.equal(u.searchParams.get('code_challenge_method'),'S256');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a.verifier));
 assert.equal(u.searchParams.get('code_challenge'),Buffer.from(hash).toString('base64url'));
 assert.ok(!u.href.includes(a.verifier));
 for(const redirectUri of ['http://pfi.cgs.my.id/api/auth/google/callback','https://pfi.cgs.my.id/other','https://pfi.cgs.my.id/api/auth/google/callback?x=1','https://u:p@pfi.cgs.my.id/api/auth/google/callback']) await assert.rejects(createGoogleTransaction({...options,redirectUri}));
});

test('Google ID token validation rejects invalid signatures, claims, nonce, audiences and stale tokens', async () => {
 const key=await generateKeyPair('RS256'),other=await generateKeyPair('RS256');
 const jwk=await exportJWK(key.publicKey);jwk.kid='test';jwk.alg='RS256';
 const jwks=createLocalJWKSet({keys:[jwk]}),clientId='test-client',nonce='expected-nonce';
 const now=Math.floor(Date.now()/1000);
 const claims={iss:'https://accounts.google.com',sub:'google-sub-1',aud:clientId,iat:now,exp:now+300,nonce,email:'test@example.com',email_verified:true,name:'Test'};
 const sign=(c=claims,signer=key.privateKey)=>new SignJWT(c).setProtectedHeader({alg:'RS256',kid:'test'}).sign(signer);
 const valid=await sign();
 assert.deepEqual(await verifyGoogleIdToken(valid,{clientId,nonce},jwks),{provider:'google',subject:'google-sub-1',email:'test@example.com',name:'Test',picture:''});
 for (const modified of [
  {...claims,iss:'https://attacker.example'}, {...claims,aud:'different'}, {...claims,nonce:'different'},
  {...claims,exp:now-60}, {...claims,iat:now-1000}, {...claims,email_verified:false},
  {...claims,sub:''}, {...claims,aud:[clientId,'other']}, {...claims,azp:'other'},
 ]) await assert.rejects(verifyGoogleIdToken(await sign(modified),{clientId,nonce},jwks));
 await assert.rejects(verifyGoogleIdToken(await sign(claims,other.privateKey),{clientId,nonce},jwks));
 await assert.rejects(verifyGoogleIdToken(valid,{clientId,nonce:''},jwks));
 const multi={...claims,aud:[clientId,'other'],azp:clientId};
 assert.equal((await verifyGoogleIdToken(await sign(multi),{clientId,nonce},jwks)).subject,'google-sub-1');
});

test('link migration preserves legacy IDs and enforces one-to-one identity ownership', async () => {
 const {DatabaseSync}=await import('node:sqlite');
 const {readFile}=await import('node:fs/promises');
 const sql=await readFile(new URL('../migrations/0006_google_identity_links.sql',import.meta.url),'utf8');
 const db=new DatabaseSync(':memory:');
 try {
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES (\'old-account-uuid\'), (\'other-uuid\');');
  db.exec(sql);db.exec(sql);
  assert.equal(db.prepare('SELECT count(*) AS n FROM google_identity_links').get().n,0);
  db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('verified-google-sub','old-account-uuid');
  assert.throws(()=>db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('verified-google-sub','other-uuid'));
  assert.throws(()=>db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('another-google-sub','old-account-uuid'));
  assert.throws(()=>db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('third-google-sub','not-a-user'));
  assert.equal(db.prepare('SELECT user_id FROM google_identity_links WHERE google_sub=?').get('verified-google-sub').user_id,'old-account-uuid');
 } finally {db.close();}
});

test('OAuth transaction storage binds browser, expires, and atomically consumes once', async () => {
 const {DatabaseSync}=await import('node:sqlite');
 const {readFile}=await import('node:fs/promises');
 const {createBrowserBinding,saveGoogleTransaction,consumeGoogleTransaction,deleteExpiredGoogleTransactions}=await import('../worker/google-transactions.js');
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('legacy');");
 sqlite.exec(await readFile(new URL('../migrations/0007_google_oauth_transactions.sql',import.meta.url),'utf8'));
 // D1-like adapter backed by real SQLite; first() maps empty result to null.
 const db={prepare(sql){return {bind(...args){return {run:async()=>sqlite.prepare(sql).run(...args),first:async()=>sqlite.prepare(sql).get(...args)||null};}}}};
 try {
  const transaction=await createGoogleTransaction({clientId:'client',redirectUri:'https://pfi.cgs.my.id/api/auth/google/callback'});
  const browserBinding=createBrowserBinding(),wrong=createBrowserBinding();
  await saveGoogleTransaction(db,{...transaction,browserBinding},1000);
  const row=sqlite.prepare('SELECT * FROM google_oauth_transactions').get();
  assert.notEqual(row.state_hash,transaction.state);assert.notEqual(row.browser_hash,browserBinding);
  assert.equal(await consumeGoogleTransaction(db,{state:transaction.state,browserBinding:wrong},1001),null);
  const result=await consumeGoogleTransaction(db,{state:transaction.state,browserBinding},1001);
  assert.equal(result.user_id,undefined);assert.equal(result.nonce,transaction.nonce);assert.equal(result.verifier,transaction.verifier);
  assert.equal(await consumeGoogleTransaction(db,{state:transaction.state,browserBinding},1001),null);
  await saveGoogleTransaction(db,{...transaction,browserBinding,purpose:'login'},2000);
  assert.equal(await consumeGoogleTransaction(db,{state:transaction.state,browserBinding},2600),null);
  await deleteExpiredGoogleTransactions(db,2600);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_oauth_transactions').get().n,0);
  await assert.rejects(saveGoogleTransaction(db,{...transaction,browserBinding,purpose:'link',userId:'legacy'},3000));
  await assert.rejects(saveGoogleTransaction(db,{...transaction,browserBinding,verifier:'bad'},3000));
  await assert.rejects(saveGoogleTransaction(db,{...transaction,browserBinding,state:'bad'},3000));
  assert.equal(await consumeGoogleTransaction(db,{state:'invalid',browserBinding},3000),null);
 } finally {sqlite.close();}
});

test('login transaction migration preserves existing OAuth drafts', async () => {
 const {DatabaseSync}=await import('node:sqlite');
 const {readFile}=await import('node:fs/promises');
 const db=new DatabaseSync(':memory:');
 try {
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('legacy');");
  db.exec(await readFile(new URL('../migrations/0007_google_oauth_transactions.sql',import.meta.url),'utf8'));
  db.prepare("INSERT INTO google_oauth_transactions(state_hash,browser_hash,nonce,verifier,purpose,user_id,expires_at) VALUES (?,?,?,?, 'link','legacy',?)")
   .run('state-hash','browser-hash','nonce','verifier',4000);
  db.exec(await readFile(new URL('../migrations/0010_google_login_transactions.sql',import.meta.url),'utf8'));
  assert.equal(db.prepare('SELECT purpose,user_id FROM google_oauth_transactions').get().purpose,'link');
  assert.equal(db.prepare('SELECT user_id FROM google_oauth_transactions').get().user_id,'legacy');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='index' AND name='google_oauth_transactions_browser_expiry'").get().n,1);
 } finally {db.close();}
});

test('Google code exchange uses Workers-safe redirects, PKCE and does not leak provider errors', async () => {
 const {exchangeGoogleCode}=await import('../worker/google-identity.js');
 const args={code:'code',verifier:'a'.repeat(43),clientId:'client',clientSecret:'secret',redirectUri:'https://pfi.cgs.my.id/api/auth/google/callback'};
 let captured;
 const token=await exchangeGoogleCode(args,async (url,options)=>{
  // Simulate the Cloudflare Workers runtime, which rejects redirect:error.
  if(options.redirect==='error') throw new TypeError('Workers does not support redirect:error');
  captured={url,options};return new Response(JSON.stringify({id_token:'id-token',access_token:'not-returned'}));
 });
 assert.equal(token,'id-token');assert.equal(captured.url,'https://oauth2.googleapis.com/token');assert.equal(captured.options.redirect,'manual');
 const form=new URLSearchParams(captured.options.body);assert.equal(form.get('code_verifier'),args.verifier);assert.equal(form.get('client_secret'),args.clientSecret);assert.equal(form.get('redirect_uri'),args.redirectUri);
 await assert.rejects(exchangeGoogleCode(args,async()=>new Response('sensitive-provider-details',{status:400})),error=>!error.message.includes('sensitive-provider-details'));
 await assert.rejects(exchangeGoogleCode({...args,redirectUri:'http://example.com/api/auth/google/callback'}));
 await assert.rejects(exchangeGoogleCode(args,async()=>new Response('{}')));
 let redirectRequests=0;
 await assert.rejects(
  exchangeGoogleCode(args,async()=>{redirectRequests+=1;return new Response(null,{status:302,headers:{location:'https://example.test/redirect'}});}),
  error=>error.providerCode==='invalid_response'&&error.status===302,
 );
 assert.equal(redirectRequests,1);
});

test('Google code exchange exposes only safe provider diagnostics', async () => {
 const {exchangeGoogleCode,googleErrorDiagnostics}=await import('../worker/google-identity.js');
 const args={code:'code',verifier:'a'.repeat(43),clientId:'client',clientSecret:'secret',redirectUri:'https://pfi.cgs.my.id/api/auth/google/callback'};
 await assert.rejects(
  exchangeGoogleCode(args,async()=>Response.json({error:'invalid_client',error_description:'sensitive-provider-details'},{status:400})),
  error=>{
   assert.equal(error.message,'Pertukaran kode Google gagal.');
   assert.equal(error.providerCode,'invalid_client');
   assert.equal(error.status,400);
   assert.deepEqual(googleErrorDiagnostics(error),{code:'GOOGLE_CODE_EXCHANGE_FAILED',providerCode:'invalid_client',status:400});
   assert.ok(!JSON.stringify(googleErrorDiagnostics(error)).includes('sensitive-provider-details'));
   return true;
  },
 );
});

test('Google sessions and existing identity links preserve account ownership and revoke access', async () => {
 const {DatabaseSync}=await import('node:sqlite'); const {readFile}=await import('node:fs/promises');
 const {createGoogleSession,findGoogleSession,revokeGoogleSession,deleteExpiredGoogleSessions}=await import('../worker/google-sessions.js');
 const {getLinkedGoogleUserId}=await import('../worker/google-links.js');
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE); INSERT INTO users VALUES ('old-id','old@example.test'),('other','other@example.test');");
 for (const file of ['0006_google_identity_links.sql','0008_google_sessions.sql']) sqlite.exec(await readFile(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const db={prepare(sql){return {bind(...args){return {run:async()=>sqlite.prepare(sql).run(...args),first:async()=>sqlite.prepare(sql).get(...args)||null};}}}};
 try {
  assert.equal(await getLinkedGoogleUserId(db,'old@example.test'),null); // email is not an account link
  sqlite.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('google-sub','old-id');
  assert.equal(await getLinkedGoogleUserId(db,'google-sub'),'old-id');
  assert.throws(()=>sqlite.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('google-sub','other'));
  assert.throws(()=>sqlite.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('other-google','old-id'));
  assert.equal(await getLinkedGoogleUserId(db,'bad\nsubject'),null);
  const a=await createGoogleSession(db,{userId:'old-id',lifetimeSeconds:60},1000);
  const b=await createGoogleSession(db,{userId:'old-id',lifetimeSeconds:60},1000);
  assert.notEqual(a,b);assert.notEqual(sqlite.prepare('SELECT token_hash FROM google_sessions LIMIT 1').get().token_hash,a);
  assert.equal((await findGoogleSession(db,a,1059)).user_id,'old-id');
  assert.equal(await findGoogleSession(db,a,1060),null);
  await revokeGoogleSession(db,a);assert.equal(await findGoogleSession(db,a,1001),null);
  assert.equal((await findGoogleSession(db,b,1001)).user_id,'old-id');
  await deleteExpiredGoogleSessions(db,1060);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n,0);
  await assert.rejects(createGoogleSession(db,{userId:'missing',lifetimeSeconds:10},1000));
  await assert.rejects(createGoogleSession(db,{userId:'old-id',lifetimeSeconds:86401},1000));
 } finally {sqlite.close();}
});
