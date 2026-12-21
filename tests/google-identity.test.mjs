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
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES (\'old-supabase-uuid\'), (\'other-uuid\');');
  db.exec(sql);db.exec(sql);
  assert.equal(db.prepare('SELECT count(*) AS n FROM google_identity_links').get().n,0);
  db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('verified-google-sub','old-supabase-uuid');
  assert.throws(()=>db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('verified-google-sub','other-uuid'));
  assert.throws(()=>db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('another-google-sub','old-supabase-uuid'));
  assert.throws(()=>db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('third-google-sub','not-a-user'));
  assert.equal(db.prepare('SELECT user_id FROM google_identity_links WHERE google_sub=?').get('verified-google-sub').user_id,'old-supabase-uuid');
 } finally {db.close();}
});
