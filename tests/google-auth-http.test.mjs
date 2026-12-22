import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFile, readdir } from 'node:fs/promises';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import worker from '../worker/index.js';
import { googleCallback, GOOGLE_COOKIE_NAMES } from '../worker/google-auth.js';
import { createGoogleSession, findGoogleSession, findGoogleSessionCsrf, setGoogleSessionCsrf } from '../worker/google-sessions.js';
import { hash } from '../worker/google-transactions.js';

async function setup() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of (await readdir(new URL('../migrations/', import.meta.url))).filter((name) => name.endsWith('.sql')).sort()) {
    sqlite.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'));
  }
  const d1 = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      let args = [];
      const api = {
        bind(...values) { args = values; return api; },
        async all() { return { results: statement.all(...args) }; },
        async first() { return statement.get(...args) || null; },
        async run() { const result = statement.run(...args); return { success: true, meta: { changes: Number(result.changes) } }; },
      };
      return api;
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) {
          try { results.push(await statement.all()); }
          catch (error) {
            if (!/does not return data/i.test(String(error?.message || error))) throw error;
            results.push(await statement.run());
          }
        }
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  const env = {
    falaq: d1,
    GOOGLE_CLIENT_ID: 'client-test',
    GOOGLE_CLIENT_SECRET: 'secret-test',
    GOOGLE_REDIRECT_URI: 'https://pfi.test/api/auth/google/callback',
  };
  return { sqlite, env };
}

function cookies(response) {
  if (typeof response.headers.getSetCookie === 'function') return response.headers.getSetCookie();
  const value = response.headers.get('set-cookie') || '';
  return value ? value.split(/,(?=\s*[^;]+=)/) : [];
}
function pair(value) { return value.split(';')[0]; }
function cookieNamed(response, name) {
  const value = cookies(response).find((item) => item.startsWith(`${name}=`));
  assert.ok(value, `missing ${name} cookie`);
  return pair(value);
}
async function startGoogle(env) {
  const response = await worker.fetch(new Request('https://pfi.test/api/auth/google/start'), env, {});
  assert.equal(response.status, 302);
  const location = new URL(response.headers.get('location'));
  return {
    response, location,
    state: location.searchParams.get('state'),
    nonce: location.searchParams.get('nonce'),
    browser: cookieNamed(response, GOOGLE_COOKIE_NAMES.browser),
  };
}
function callbackUrl(start) {
  return `https://pfi.test/api/auth/google/callback?code=test-code&state=${encodeURIComponent(start.state)}`;
}
function addLegacy(sqlite, id = 'legacy-id', email = 'legacy@example.test') {
  sqlite.prepare('INSERT INTO users (id,email,name,created) VALUES (?,?,?,?)').run(id, email, 'Akun Lama', new Date().toISOString());
}

test('direct Google HTTP flow preserves IDs, sets secure cookies, enforces CSRF, and revokes logout', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite);
  sqlite.prepare("UPDATE users SET username='pengamat-baru' WHERE id='legacy-id'").run();
  const key = await generateKeyPair('RS256');
  const jwk = await exportJWK(key.publicKey);
  jwk.kid = 'http-test'; jwk.alg = 'RS256'; jwk.use = 'sig';
  let idToken = '';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === 'https://oauth2.googleapis.com/token') return Response.json({ id_token: idToken });
    if (url === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [jwk] });
    throw new Error(`unexpected test fetch: ${url}`);
  };
  try {
    const start = await startGoogle(env);
    const now = Math.floor(Date.now() / 1000);
    idToken = await new SignJWT({
      nonce: start.nonce, email: 'new@example.test', email_verified: true,
      name: 'Pengamat Baru', picture: 'https://example.test/avatar.jpg',
    }).setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
      .setIssuer('https://accounts.google.com').setAudience('client-test')
      .setSubject('google-sub-new').setIssuedAt(now).setExpirationTime(now + 300).sign(key.privateKey);
    const callback = await worker.fetch(new Request(callbackUrl(start), {
      headers: { cookie: start.browser },
    }), env, {});
    assert.equal(callback.status, 302);
    assert.equal(callback.headers.get('location'), '/onboarding?masuk=1');
    const replay = await worker.fetch(new Request(callbackUrl(start), {
      headers: { cookie: start.browser },
    }), env, {});
    assert.equal(replay.status, 302);
    assert.match(replay.headers.get('location'), /sesi_kedaluwarsa/);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 1);
    const sessionCookie = cookieNamed(callback, GOOGLE_COOKIE_NAMES.session);
    const csrfCookie = cookieNamed(callback, GOOGLE_COOKIE_NAMES.csrf);
    const sessionSetCookie = cookies(callback).find((item) => item.startsWith(`${GOOGLE_COOKIE_NAMES.session}=`));
    const csrfSetCookie = cookies(callback).find((item) => item.startsWith(`${GOOGLE_COOKIE_NAMES.csrf}=`));
    assert.match(sessionSetCookie, /HttpOnly/); assert.match(sessionSetCookie, /Secure/); assert.match(sessionSetCookie, /SameSite=Lax/);
    assert.doesNotMatch(csrfSetCookie, /HttpOnly/); assert.match(csrfSetCookie, /Secure/);
    const user = sqlite.prepare("SELECT * FROM users WHERE email='new@example.test'").get();
    assert.ok(user.id.startsWith('google-'));
    assert.equal(user.name, 'Pengamat Baru');
    assert.equal(user.email, 'new@example.test');
    assert.equal(user.onboarding_required, 1);
    assert.equal(user.whatsapp, '');
    assert.equal(user.username, 'pengamat-baru-2');
    assert.equal(sqlite.prepare('SELECT user_id FROM google_identity_links WHERE google_sub=?').get('google-sub-new').user_id, user.id);
    assert.equal(sqlite.prepare('SELECT id FROM users WHERE id=?').get('legacy-id').id, 'legacy-id');
    assert.notEqual(sqlite.prepare('SELECT csrf_hash FROM google_sessions').get().csrf_hash, pair(csrfCookie).split('=')[1]);

    const session = await worker.fetch(new Request('https://pfi.test/api/auth/google/session', {
      headers: { cookie: `${sessionCookie}; ${csrfCookie}` },
    }), env, {});
    assert.equal(session.status, 200); assert.equal((await session.json()).authenticated, true);
    const profile = await worker.fetch(new Request('https://pfi.test/api/session', {
      headers: { cookie: `${sessionCookie}; ${csrfCookie}` },
    }), env, {});
    assert.equal(profile.status, 200);
    const profileBody = await profile.json();
    assert.equal(profileBody.account.id, user.id);
    assert.equal(profileBody.account.onboardingRequired, true);
    assert.equal(profileBody.account.whatsapp, '');

    const mutation = (headers = {}) => worker.fetch(new Request('https://pfi.test/api/preferences', {
      method: 'PUT', headers: { cookie: `${sessionCookie}; ${csrfCookie}`, 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ theme: 'dark' }),
    }), env, {});
    assert.equal((await mutation()).status, 403);
    assert.equal((await mutation({ 'X-PFI-CSRF': pair(csrfCookie).split('=')[1] })).status, 200);
    const logout = await worker.fetch(new Request('https://pfi.test/api/auth/google/logout', {
      method: 'POST', headers: {
        cookie: `${sessionCookie}; ${csrfCookie}`, 'X-PFI-Request': 'workspace',
        'X-PFI-CSRF': pair(csrfCookie).split('=')[1], 'content-type': 'application/json',
      }, body: '{}',
    }), env, {});
    assert.equal(logout.status, 200);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 0);
    const afterLogout = await worker.fetch(new Request('https://pfi.test/api/auth/google/session', {
      headers: { cookie: `${sessionCookie}; ${csrfCookie}` },
    }), env, {});
    assert.equal((await afterLogout.json()).authenticated, false);
  } finally { globalThis.fetch = originalFetch; sqlite.close(); }
});

test('direct Google requires an explicit callback instead of trusting the request origin', async () => {
  const { sqlite, env } = await setup();
  delete env.GOOGLE_REDIRECT_URI;
  try {
    const response = await worker.fetch(new Request('https://attacker.example/api/auth/google/start'), env, {});
    assert.equal(response.status, 302);
    assert.match(response.headers.get('location'), /auth_error=(google_belum_dikonfigurasi|callback_tidak_valid)/);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_oauth_transactions').get().n, 0);
    const browserCookie = cookies(response).find((item) => item.startsWith(`${GOOGLE_COOKIE_NAMES.browser}=`));
    assert.ok(browserCookie);
    assert.match(browserCookie, /=;/);
    const health = await worker.fetch(new Request('https://pfi.test/api/health'), env, {});
    assert.equal(health.status, 503);
    assert.equal((await health.json()).authentication, 'missing_redirect_uri');
  } finally { sqlite.close(); }
});

test('cookie security follows the runtime URL and ignores a spoofed forwarded protocol', async () => {
  const { sqlite, env } = await setup();
  try {
    const insecure = await worker.fetch(new Request('http://pfi.test/api/auth/google/start', {
      headers: { 'x-forwarded-proto': 'https' },
    }), env, {});
    assert.equal(insecure.status, 302);
    const insecureCookie = cookies(insecure).find((item) => item.startsWith(`${GOOGLE_COOKIE_NAMES.browser}=`));
    assert.ok(insecureCookie);
    assert.doesNotMatch(insecureCookie, /; Secure/i);

    const secure = await worker.fetch(new Request('https://pfi.test/api/auth/google/start', {
      headers: { 'x-forwarded-proto': 'http' },
    }), env, {});
    assert.equal(secure.status, 302);
    const secureCookie = cookies(secure).find((item) => item.startsWith(`${GOOGLE_COOKIE_NAMES.browser}=`));
    assert.ok(secureCookie);
    assert.match(secureCookie, /; Secure/i);
  } finally { sqlite.close(); }
});

test('an email conflict never selects or merges the legacy account', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite, 'old-account-id', 'Same@Example.Test');
  try {
    const start = await startGoogle(env);
    const response = await googleCallback(new Request(callbackUrl(start), { headers: { cookie: start.browser } }), env, {
      exchangeFn: async () => 'not-used',
      verifyFn: async () => ({ provider: 'google', subject: 'google-sub-conflict', email: 'same@example.test', name: 'Baru', picture: '' }),
    });
    assert.equal(response.status, 302);
    assert.match(response.headers.get('location'), /akun_email_sudah_terpakai/);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_identity_links').get().n, 0);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 0);
    assert.equal(sqlite.prepare('SELECT id FROM users').get().id, 'old-account-id');
  } finally { sqlite.close(); }
});

test('an existing Google link keeps the original user ID and memberships', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite, 'linked-user', 'linked@example.test');
  sqlite.exec("INSERT INTO groups(id,name) VALUES ('g1','Grup'); INSERT INTO memberships(group_id,user_id) VALUES ('g1','linked-user');");
  sqlite.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('google-sub-linked', 'linked-user');
  try {
    const start = await startGoogle(env);
    const response = await googleCallback(new Request(callbackUrl(start), { headers: { cookie: start.browser } }), env, {
      exchangeFn: async () => 'not-used',
      verifyFn: async () => ({ provider: 'google', subject: 'google-sub-linked', email: 'linked@example.test', name: 'Google Lama', picture: '' }),
    });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/?masuk=1');
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
    assert.equal(sqlite.prepare('SELECT user_id FROM google_identity_links WHERE google_sub=?').get('google-sub-linked').user_id, 'linked-user');
    assert.equal(sqlite.prepare('SELECT user_id FROM google_sessions').get().user_id, 'linked-user');
    assert.equal(sqlite.prepare('SELECT user_id FROM memberships WHERE group_id=?').get('g1').user_id, 'linked-user');
    const sessionCookie = cookieNamed(response, GOOGLE_COOKIE_NAMES.session);
    const profile = await worker.fetch(new Request('https://pfi.test/api/session', {
      headers: { cookie: sessionCookie },
    }), env, {});
    assert.equal(profile.status, 200);
    const data = await profile.json();
    assert.equal(data.account.id, 'linked-user');
    assert.equal(data.account.onboardingRequired, false);
    assert.equal(data.account.username, 'akun-lama');
    assert.deepEqual(data.groups, ['g1']);
  } finally { sqlite.close(); }
});

test('an existing deterministic Google ID is never adopted without an existing verified link', async () => {
  const { sqlite, env } = await setup();
  const subject = 'google-sub-collision';
  const existingId = `google-${await hash(subject)}`;
  sqlite.prepare('INSERT INTO users (id,email,name,created) VALUES (?,?,?,?)')
    .run(existingId, 'different@example.test', 'Akun Yang Sudah Ada', new Date().toISOString());
  try {
    const start = await startGoogle(env);
    const response = await googleCallback(new Request(callbackUrl(start), { headers: { cookie: start.browser } }), env, {
      exchangeFn: async () => 'not-used',
      verifyFn: async () => ({ provider: 'google', subject, email: 'new@example.test', name: 'Baru', picture: '' }),
    });
    assert.equal(response.status, 302);
    assert.match(response.headers.get('location'), /akun_google_sudah_terhubung/);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
    assert.equal(sqlite.prepare('SELECT email FROM users WHERE id=?').get(existingId).email, 'different@example.test');
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_identity_links').get().n, 0);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 0);
  } finally { sqlite.close(); }
});

test('callback rolls back a new user, link, and session when session insertion fails', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite);
  const oldToken = await createGoogleSession(env.falaq, {
    userId: 'legacy-id', lifetimeSeconds: 60, csrfToken: 'a'.repeat(43),
  });
  sqlite.exec(`CREATE TRIGGER fail_google_session_insert BEFORE INSERT ON google_sessions
    BEGIN SELECT RAISE(ABORT, 'google_sessions insert failed'); END;`);
  try {
    const start = await startGoogle(env);
    const response = await googleCallback(new Request(callbackUrl(start), {
      headers: { cookie: `${start.browser}; ${GOOGLE_COOKIE_NAMES.session}=${oldToken}` },
    }), env, {
      exchangeFn: async () => 'not-used',
      verifyFn: async () => ({ provider: 'google', subject: 'google-sub-atomic', email: 'atomic@example.test', name: 'Atomic User', picture: '' }),
    });
    assert.equal(response.status, 302);
    assert.match(response.headers.get('location'), /sesi_gagal_dibuat/);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_identity_links').get().n, 0);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 1);
    assert.equal((await findGoogleSession(env.falaq, oldToken)).user_id, 'legacy-id');
  } finally { sqlite.close(); }
});

test('Authorization headers cannot override a direct Google session and the old linking route is unavailable', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite, 'legacy-id', 'legacy@example.test');
  addLegacy(sqlite, 'google-id', 'google@example.test');
  sqlite.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)').run('google-sub', 'google-id');
  const directToken = await createGoogleSession(env.falaq, {
    userId: 'google-id', lifetimeSeconds: 60, csrfToken: 'a'.repeat(43),
  });
  const cookie = `${GOOGLE_COOKIE_NAMES.session}=${directToken}; ${GOOGLE_COOKIE_NAMES.csrf}=${'a'.repeat(43)}`;
  const headers = {
    authorization: 'Bearer not-an-identity-token', cookie,
    'X-PFI-CSRF': 'a'.repeat(43), 'X-PFI-Request': 'workspace',
    'content-type': 'application/json',
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('unexpected external identity request'); };
  try {
    const response = await worker.fetch(new Request('https://pfi.test/api/session', {
      headers: { authorization: headers.authorization, cookie },
    }), env, {});
    assert.equal(response.status, 200);
    assert.equal((await response.json()).account.id, 'google-id');
    const mutation = await worker.fetch(new Request('https://pfi.test/api/preferences', {
      method: 'PUT', headers, body: JSON.stringify({ theme: 'dark' }),
    }), env, {});
    assert.equal(mutation.status, 200);
    const removed = await worker.fetch(new Request('https://pfi.test/api/auth/google/link/start', {
      method: 'POST', headers, body: JSON.stringify({ confirm: true }),
    }), env, {});
    assert.equal(removed.status, 501);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_oauth_transactions').get().n, 0);
  } finally { globalThis.fetch = originalFetch; sqlite.close(); }
});

test('Google-only health checks require the CSRF schema as well as its tables', async () => {
  const { sqlite, env } = await setup();
  try {
    const ready = await worker.fetch(new Request('https://pfi.test/api/health'), env, {});
    assert.equal(ready.status, 200);
    const readyBody = await ready.json();
    assert.equal(readyBody.authentication, 'google_direct_configured');
    assert.equal(readyBody.schema.ready, true);
    sqlite.exec('ALTER TABLE google_sessions DROP COLUMN csrf_hash');
    const degraded = await worker.fetch(new Request('https://pfi.test/api/health'), env, {});
    assert.equal(degraded.status, 503);
    const degradedBody = await degraded.json();
    assert.equal(degradedBody.schema.ready, false);
    assert.deepEqual(degradedBody.schema.missingColumns, ['google_sessions.csrf_hash']);
  } finally { sqlite.close(); }
});

test('a legacy database without Google tables fails safely during rollback', async () => {
  const { sqlite, env } = await setup();
  sqlite.exec('DROP TABLE google_sessions; DROP TABLE google_oauth_transactions; DROP TABLE google_identity_links;');
  const stale = 'a'.repeat(43);
  const cookie = `${GOOGLE_COOKIE_NAMES.session}=${stale}`;
  try {
    const session = await worker.fetch(new Request('https://pfi.test/api/auth/google/session', {
      headers: { cookie },
    }), env, {});
    assert.equal(session.status, 503);
    assert.equal((await session.json()).authenticated, false);
    const publicSession = await worker.fetch(new Request('https://pfi.test/api/session', {
      headers: { cookie },
    }), env, {});
    assert.equal(publicSession.status, 200);
    assert.equal((await publicSession.json()).account, null);
    const mutation = await worker.fetch(new Request('https://pfi.test/api/preferences', {
      method: 'PUT', headers: { cookie, 'content-type': 'application/json' }, body: '{"theme":"dark"}',
    }), env, {});
    assert.equal(mutation.status, 503);
    assert.equal((await mutation.json()).code, 'GOOGLE_SCHEMA_MISSING');
    const start = await worker.fetch(new Request('https://pfi.test/api/auth/google/start'), env, {});
    assert.equal(start.status, 302);
    assert.match(start.headers.get('location'), /google_migration_required/);
  } finally { sqlite.close(); }
});

test('CSRF rotation rejects a stale compare-and-swap', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite);
  try {
    const token = await createGoogleSession(env.falaq, {
      userId: 'legacy-id', lifetimeSeconds: 60, csrfToken: 'a'.repeat(43),
    });
    const before = await findGoogleSessionCsrf(env.falaq, token);
    assert.ok(before.csrf_hash);
    assert.equal(await setGoogleSessionCsrf(env.falaq, token, 'b'.repeat(43), undefined, before.csrf_hash), true);
    // A stale CAS write is rejected even if it repeats the same token.
    assert.equal(await setGoogleSessionCsrf(env.falaq, token, 'b'.repeat(43), undefined, before.csrf_hash), false);
    assert.equal(await setGoogleSessionCsrf(env.falaq, token, 'c'.repeat(43), undefined, before.csrf_hash), false);
    const after = await findGoogleSessionCsrf(env.falaq, token);
    assert.notEqual(after.csrf_hash, before.csrf_hash);
  } finally { sqlite.close(); }
});

test('session refresh rotates a missing CSRF cookie without extending the session', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite);
  try {
    const token = await createGoogleSession(env.falaq, {
      userId: 'legacy-id', lifetimeSeconds: 60, csrfToken: 'a'.repeat(43),
    });
    const response = await worker.fetch(new Request('https://pfi.test/api/auth/google/session', {
      headers: { cookie: `${GOOGLE_COOKIE_NAMES.session}=${token}` },
    }), env, {});
    assert.equal(response.status, 200);
    assert.equal((await response.json()).authenticated, true);
    const rotatedCsrf = cookieNamed(response, GOOGLE_COOKIE_NAMES.csrf);
    assert.notEqual(rotatedCsrf, `${GOOGLE_COOKIE_NAMES.csrf}=${'a'.repeat(43)}`);
    const mutation = await worker.fetch(new Request('https://pfi.test/api/preferences', {
      method: 'PUT', headers: {
        cookie: `${GOOGLE_COOKIE_NAMES.session}=${token}; ${rotatedCsrf}`,
        'X-PFI-CSRF': rotatedCsrf.split('=')[1], 'content-type': 'application/json',
      }, body: JSON.stringify({ theme: 'dark' }),
    }), env, {});
    assert.equal(mutation.status, 200);
    assert.equal(sqlite.prepare('SELECT expires_at-created_at AS lifetime FROM google_sessions').get().lifetime, 60);
  } finally { sqlite.close(); }
});

test('onboarding stores required identity fields and clears its flag only after a valid save', async () => {
  const { sqlite, env } = await setup();
  const csrf = 'a'.repeat(43);
  sqlite.prepare(`INSERT INTO users
    (id,email,name,username,created,onboarding_required,whatsapp)
    VALUES (?,?,?,?,?,?,?)`)
    .run('new-user', 'new@example.test', 'Nama Google', 'suggested-user', new Date().toISOString(), 1, '');
  sqlite.prepare(`INSERT INTO users (id,email,name,username,created,onboarding_required)
    VALUES (?,?,?,?,?,?)`)
    .run('other-user', 'other@example.test', 'Pengguna Lain', 'taken-user', new Date().toISOString(), 0);
  const token = await createGoogleSession(env.falaq, {
    userId: 'new-user', lifetimeSeconds: 3600, csrfToken: csrf,
  });
  const headers = {
    cookie: `${GOOGLE_COOKIE_NAMES.session}=${token}; ${GOOGLE_COOKIE_NAMES.csrf}=${csrf}`,
    'content-type': 'application/json', 'X-PFI-CSRF': csrf,
  };
  const update = (body) => worker.fetch(new Request('https://pfi.test/api/profile', {
    method: 'PUT', headers, body: JSON.stringify(body),
  }), env, {});
  try {
    const session = await worker.fetch(new Request('https://pfi.test/api/session', { headers }), env, {});
    assert.equal((await session.json()).account.onboardingRequired, true);

    const missingWhatsApp = await update({ name: 'Nama Baru', username: 'new-name', whatsapp: '', completeOnboarding: true });
    assert.equal(missingWhatsApp.status, 400);
    assert.equal(sqlite.prepare("SELECT onboarding_required FROM users WHERE id='new-user'").get().onboarding_required, 1);

    const nullName = await update({ name: null });
    assert.equal(nullName.status, 400);
    const invalidBody = await worker.fetch(new Request('https://pfi.test/api/profile', {
      method: 'PUT', headers, body: 'null',
    }), env, {});
    assert.equal(invalidBody.status, 400);
    assert.equal(sqlite.prepare("SELECT onboarding_required FROM users WHERE id='new-user'").get().onboarding_required, 1);

    const duplicate = await update({ name: 'Nama Baru', username: 'taken-user', whatsapp: '+628123456789', completeOnboarding: true });
    assert.equal(duplicate.status, 409);
    assert.equal(sqlite.prepare("SELECT onboarding_required FROM users WHERE id='new-user'").get().onboarding_required, 1);

    const invalidUsername = await update({ name: 'Nama Baru', username: 'Bad_Name', whatsapp: '+628123456789', completeOnboarding: true });
    assert.equal(invalidUsername.status, 400);
    assert.equal(sqlite.prepare("SELECT onboarding_required FROM users WHERE id='new-user'").get().onboarding_required, 1);

    const saved = await update({
      name: 'Nama Baru', username: 'new-name', whatsapp: '+62 812-3456-7890',
      org: 'Observatorium PFI', bio: 'Pengamat hilal', avatarUrl: 'https://example.test/avatar.jpg',
      coverTheme: 'rings', completeOnboarding: true,
    });
    assert.equal(saved.status, 200);
    const savedBody = await saved.json();
    assert.equal(savedBody.onboardingRequired, false);
    assert.equal(savedBody.whatsapp, '+62 812-3456-7890');
    assert.equal(savedBody.username, 'new-name');
    assert.equal(sqlite.prepare("SELECT onboarding_required FROM users WHERE id='new-user'").get().onboarding_required, 0);
    assert.equal(sqlite.prepare("SELECT org FROM users WHERE id='new-user'").get().org, 'Observatorium PFI');

    const partial = await update({ org: 'Lembaga Baru' });
    assert.equal(partial.status, 200);
    const partialBody = await partial.json();
    assert.equal(partialBody.name, 'Nama Baru');
    assert.equal(partialBody.username, 'new-name');
    assert.equal(partialBody.whatsapp, '+62 812-3456-7890');

    const publicProfile = await worker.fetch(new Request('https://pfi.test/api/users/new-name'), env, {});
    const publicBody = await publicProfile.json();
    assert.equal(publicProfile.status, 200);
    assert.equal(publicBody.whatsapp, undefined);
    assert.equal(publicBody.onboardingRequired, undefined);
    assert.equal(publicBody.email, undefined);
  } finally { sqlite.close(); }
});

test('a pre-CSRF session is repaired only after migration 0009', async () => {
  const { sqlite, env } = await setup();
  addLegacy(sqlite);
  try {
    const token = await createGoogleSession(env.falaq, {
      userId: 'legacy-id', lifetimeSeconds: 60, csrfToken: 'a'.repeat(43),
    });
    sqlite.exec('ALTER TABLE google_sessions DROP COLUMN csrf_hash');
    const request = () => new Request('https://pfi.test/api/auth/google/session', {
      headers: { cookie: `${GOOGLE_COOKIE_NAMES.session}=${token}` },
    });
    const before = await worker.fetch(request(), env, {});
    assert.equal(before.status, 503);
    sqlite.exec(await readFile(new URL('../migrations/0009_google_session_csrf.sql', import.meta.url), 'utf8'));
    const after = await worker.fetch(request(), env, {});
    assert.equal(after.status, 200);
    assert.equal((await after.json()).authenticated, true);
    const csrf = cookieNamed(after, GOOGLE_COOKIE_NAMES.csrf);
    const mutation = await worker.fetch(new Request('https://pfi.test/api/preferences', {
      method: 'PUT', headers: {
        cookie: `${GOOGLE_COOKIE_NAMES.session}=${token}; ${csrf}`,
        'X-PFI-CSRF': pair(csrf).split('=')[1], 'content-type': 'application/json',
      }, body: '{"theme":"dark"}',
    }), env, {});
    assert.equal(mutation.status, 200);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 1);
  } finally { sqlite.close(); }
});

test('a returning Google subject skips onboarding after the first profile is completed', async () => {
  const { sqlite, env } = await setup();
  const identity = {
    provider: 'google', subject: 'google-sub-returning', email: 'returning@example.test',
    name: 'Returning User', picture: '',
  };
  const dependencies = {
    exchangeFn: async () => 'test-id-token', verifyFn: async () => identity,
  };
  try {
    const firstStart = await startGoogle(env);
    const first = await googleCallback(new Request(callbackUrl(firstStart), {
      headers: { cookie: firstStart.browser },
    }), env, dependencies);
    assert.equal(first.headers.get('location'), '/onboarding?masuk=1');
    const sessionCookie = cookieNamed(first, GOOGLE_COOKIE_NAMES.session);
    const csrfCookie = cookieNamed(first, GOOGLE_COOKIE_NAMES.csrf);
    const csrf = pair(csrfCookie).split('=')[1];
    const completed = await worker.fetch(new Request('https://pfi.test/api/profile', {
      method: 'PUT',
      headers: {
        cookie: `${sessionCookie}; ${csrfCookie}`, 'content-type': 'application/json',
        'X-PFI-CSRF': csrf,
      },
      body: JSON.stringify({
        name: 'Returning User', username: 'returning-user', whatsapp: '+628123456789',
        completeOnboarding: true,
      }),
    }), env, {});
    assert.equal(completed.status, 200);
    assert.equal((await completed.json()).onboardingRequired, false);

    const secondStart = await startGoogle(env);
    const second = await googleCallback(new Request(callbackUrl(secondStart), {
      headers: { cookie: secondStart.browser },
    }), env, dependencies);
    assert.equal(second.status, 302);
    assert.equal(second.headers.get('location'), '/?masuk=1');
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM google_identity_links').get().n, 1);
    assert.equal(sqlite.prepare("SELECT onboarding_required FROM users WHERE email='returning@example.test'").get().onboarding_required, 0);
  } finally { sqlite.close(); }
});

test('Google callback preserves allowlisted provider errors without response descriptions', async () => {
  const { sqlite, env } = await setup();
  try {
    const response = await googleCallback(new Request('https://pfi.test/api/auth/google/callback?error=redirect_uri_mismatch&error_description=sensitive-provider-details'), env, {});
    assert.equal(response.status, 302);
    const location = new URL(response.headers.get('location'), 'https://pfi.test');
    assert.equal(location.searchParams.get('auth_error'), 'redirect_uri_mismatch');
    assert.equal(location.searchParams.has('error_description'), false);
  } finally { sqlite.close(); }
});

test('Google callback separates code exchange failure and hides raw errors', async () => {
  const { sqlite, env } = await setup();
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args);
  try {
    const start = await startGoogle(env);
    let verifyCalled = false;
    const response = await googleCallback(new Request(callbackUrl(start), {
      headers: { cookie: start.browser },
    }), env, {
      exchangeFn: async () => { throw new Error('sensitive-exchange-response'); },
      verifyFn: async () => { verifyCalled = true; return {}; },
    });
    const location = new URL(response.headers.get('location'), 'https://pfi.test');
    assert.equal(location.searchParams.get('auth_error'), 'google_code_exchange_failed');
    assert.equal(verifyCalled, false);
    assert.ok(!JSON.stringify(warnings).includes('sensitive-exchange-response'));
  } finally {
    console.warn = originalWarn;
    sqlite.close();
  }
});

test('Google callback separates ID token verification failure and hides raw errors', async () => {
  const { sqlite, env } = await setup();
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args);
  try {
    const start = await startGoogle(env);
    const response = await googleCallback(new Request(callbackUrl(start), {
      headers: { cookie: start.browser },
    }), env, {
      exchangeFn: async () => 'test-id-token',
      verifyFn: async () => { throw new Error('sensitive-verification-response'); },
    });
    const location = new URL(response.headers.get('location'), 'https://pfi.test');
    assert.equal(location.searchParams.get('auth_error'), 'identitas_tidak_valid');
    assert.ok(!JSON.stringify(warnings).includes('sensitive-verification-response'));
  } finally {
    console.warn = originalWarn;
    sqlite.close();
  }
});
