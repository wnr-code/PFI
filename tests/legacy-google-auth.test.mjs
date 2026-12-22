import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { database } from '../server/database.mjs';
import { ensureLegacyGoogleSchema } from '../server/google-schema.mjs';
import { createApi } from '../server/api.mjs';
import { sqliteD1Adapter } from '../server/d1-adapter.mjs';
import { createGoogleSession } from '../worker/google-sessions.js';

const CALLBACK_PATH = '/api/auth/google/callback';
const REDIRECT_URI = `https://pfi.test${CALLBACK_PATH}`;

async function setup(claims, overrides = {}) {
  const db = database(':memory:');
  const app = express();
  app.use('/api', createApi(db, {
    googleClientId: overrides.googleClientId ?? 'client-test',
    googleClientSecret: overrides.googleClientSecret ?? 'secret-test',
    googleRedirectUri: overrides.googleRedirectUri ?? REDIRECT_URI,
    googleDependencies: {
      exchangeFn: async () => 'test-id-token',
      verifyFn: async () => claims,
    },
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    db, base,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      db.close();
    },
  };
}

function cookies(response) {
  return typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : (response.headers.get('set-cookie') || '').split(/,(?=\s*[^;]+=)/).filter(Boolean);
}
function cookieNamed(response, name) {
  const value = cookies(response).find((item) => item.startsWith(`${name}=`));
  assert.ok(value, `missing ${name} cookie`);
  return value.split(';')[0];
}
async function start(base) {
  const response = await fetch(`${base}/api/auth/google/start`, { redirect: 'manual' });
  assert.equal(response.status, 302);
  const location = new URL(response.headers.get('location'));
  return {
    response, location,
    state: location.searchParams.get('state'),
    browser: cookieNamed(response, 'pfi_google_browser'),
  };
}
async function callback(base, flow, browser = flow.browser) {
  return fetch(`${base}${CALLBACK_PATH}?code=test-code&state=${encodeURIComponent(flow.state)}`, {
    redirect: 'manual', headers: { cookie: browser },
  });
}
function claims(overrides = {}) {
  return {
    provider: 'google', subject: 'google-sub-new', email: 'new@example.test',
    name: 'Pengamat Baru', picture: '', ...overrides,
  };
}
async function sessionFor(db, userId) {
  const csrf = 'b'.repeat(43);
  const token = await createGoogleSession(sqliteD1Adapter(db), {
    userId, lifetimeSeconds: 3600, csrfToken: csrf,
  });
  return { cookie: `pfi_google_session=${token}; pfi_google_csrf=${csrf}`, csrf };
}

test('legacy Google callback creates an account, enforces CSRF, and revokes only the Google session', async () => {
  const context = await setup(claims({ picture: 'https://example.test/google-avatar.jpg' }));
  const { db, base } = context;
  try {
    db.prepare("INSERT INTO accounts(id,email,name,password,created,username) VALUES(?,?,?,?,?,?)")
      .run('legacy-id', 'legacy@example.test', 'Akun Lama', 'old-password-hash', new Date().toISOString(), 'pengamat-baru');
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('nusantara','legacy-id')").run();
    db.prepare('INSERT INTO sessions(token,user_id,expires) VALUES(?,?,?)')
      .run('old-session-hash', 'legacy-id', Date.now() + 100000);

    const flow = await start(base);
    const result = await callback(base, flow);
    assert.equal(result.status, 302);
    assert.equal(result.headers.get('location'), '/onboarding?masuk=1');
    const sessionCookie = cookieNamed(result, 'pfi_google_session');
    const csrfCookie = cookieNamed(result, 'pfi_google_csrf');
    const cookie = `${sessionCookie}; ${csrfCookie}`;
    const csrf = csrfCookie.split('=')[1];
    const user = db.prepare("SELECT * FROM accounts WHERE email='new@example.test'").get();
    assert.ok(user.id.startsWith('google-'));
    assert.equal(user.password, '');
    assert.equal(user.name, 'Pengamat Baru');
    assert.equal(user.email, 'new@example.test');
    assert.equal(user.avatar_url, 'https://example.test/google-avatar.jpg');
    assert.equal(user.onboarding_required, 1);
    assert.equal(user.whatsapp, '');
    assert.equal(user.username, 'pengamat-baru-2');
    assert.equal(db.prepare('SELECT user_id FROM google_identity_links WHERE google_sub=?').get('google-sub-new').user_id, user.id);
    assert.equal(db.prepare("SELECT name FROM accounts WHERE id='legacy-id'").get().name, 'Akun Lama');
    assert.equal(db.prepare("SELECT user_id FROM memberships WHERE group_id='nusantara'").get().user_id, 'legacy-id');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 1);

    const profile = await fetch(`${base}/api/session`, { headers: { cookie } });
    assert.equal(profile.status, 200);
    const profileBody = await profile.json();
    assert.equal(profileBody.account.id, user.id);
    assert.equal(profileBody.account.onboardingRequired, true);
    assert.equal(profileBody.account.whatsapp, '');
    const oldCookieProfile = await fetch(`${base}/api/session`, { headers: { cookie: 'pfi_session=old-session-hash' } });
    assert.equal((await oldCookieProfile.json()).account, null);
    const bearerProfile = await fetch(`${base}/api/session`, { headers: { authorization: 'Bearer not-a-google-session' } });
    assert.equal((await bearerProfile.json()).account, null);

    const mutation = (headers = {}) => fetch(`${base}/api/preferences`, {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace', ...headers },
      body: JSON.stringify({ theme: 'dark' }),
    });
    assert.equal((await mutation()).status, 403);
    assert.equal((await mutation({ 'x-pfi-csrf': csrf })).status, 200);

    const logout = await fetch(`${base}/api/auth/google/logout`, {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace', 'x-pfi-csrf': csrf },
      body: '{}',
    });
    assert.equal(logout.status, 200);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 0);
    assert.equal(db.prepare("SELECT id FROM accounts WHERE id='legacy-id'").get().id, 'legacy-id');
    assert.equal((await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-pfi-request': 'workspace' }, body: '{}',
    })).status, 404);
  } finally { await context.close(); }
});

test('legacy email conflicts never merge an existing account', async () => {
  const context = await setup(claims({ email: 'legacy@example.test' }));
  const { db, base } = context;
  try {
    db.prepare("INSERT INTO accounts(id,email,name,password,created) VALUES(?,?,?,?,?)")
      .run('legacy-id', 'legacy@example.test', 'Akun Lama', 'old-password-hash', new Date().toISOString());
    const flow = await start(base);
    const result = await callback(base, flow);
    assert.equal(result.status, 302);
    assert.match(result.headers.get('location'), /akun_email_sudah_terpakai/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM accounts WHERE email='legacy@example.test'").get().n, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM google_identity_links').get().n, 0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM google_sessions').get().n, 0);
  } finally { await context.close(); }
});

test('an existing legacy Google link keeps the original ID and memberships', async () => {
  const context = await setup(claims({ subject: 'google-sub-legacy', email: 'changed@example.test' }));
  const { db, base } = context;
  try {
    db.prepare("INSERT INTO accounts(id,email,name,password,created) VALUES(?,?,?,?,?)")
      .run('legacy-id', 'legacy@example.test', 'Akun Lama', 'old-password-hash', new Date().toISOString());
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('nusantara','legacy-id')").run();
    db.prepare("INSERT INTO google_identity_links(google_sub,user_id) VALUES('google-sub-legacy','legacy-id')").run();
    const flow = await start(base);
    const result = await callback(base, flow);
    assert.equal(result.status, 302);
    assert.equal(result.headers.get('location'), '/?masuk=1');
    const sessionCookie = cookieNamed(result, 'pfi_google_session');
    const csrfCookie = cookieNamed(result, 'pfi_google_csrf');
    const profile = await fetch(`${base}/api/session`, { headers: { cookie: `${sessionCookie}; ${csrfCookie}` } });
    const profileBody = await profile.json();
    assert.equal(profileBody.account.id, 'legacy-id');
    assert.equal(profileBody.account.onboardingRequired, false);
    assert.equal(profileBody.account.username, 'akun-lama');
    assert.equal(db.prepare("SELECT user_id FROM memberships WHERE group_id='nusantara'").get().user_id, 'legacy-id');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM accounts WHERE email='changed@example.test'").get().n, 0);
  } finally { await context.close(); }
});

test('legacy private posts, group posts, photos, and metadata enforce access control', async () => {
  const context = await setup(claims());
  const { db, base } = context;
  try {
    for (const [id, email] of [['owner-id', 'owner@example.test'], ['other-id', 'other@example.test']]) {
      db.prepare("INSERT INTO accounts(id,email,name,password,created) VALUES(?,?,?,?,?)")
        .run(id, email, id, 'old-password-hash', new Date().toISOString());
    }
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('nusantara','other-id')").run();
    const insertPost = (id, userId, type, status, groupId, details, reviewNote = '') => {
      db.prepare(`INSERT INTO posts
        (id,user_id,author,type,title,body,city,details,group_id,status,review_note,created)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id, userId, userId, type, id, 'Public body', 'Tasik', JSON.stringify(details), groupId, status, reviewNote, new Date().toISOString());
    };
    insertPost('public-post', 'other-id', 'diskusi', '', '', { latitude: 1, weather: { secret: 'private' }, email: 'secret@example.test', sessionToken: 'secret' }, 'reviewer-only');
    insertPost('pending-post', 'owner-id', 'rukyat', 'pending', '', { latitude: 2, sessionToken: 'secret' });
    insertPost('group-post', 'other-id', 'diskusi', '', 'nusantara', {});
    db.prepare("UPDATE accounts SET username='pengamat-lain',avatar_url='https://example.test/other.jpg' WHERE id='other-id'").run();
    db.prepare('INSERT INTO comments(id,post_id,user_id,body,created) VALUES(?,?,?,?,?)')
      .run('public-comment', 'public-post', 'other-id', 'Komentar publik', new Date().toISOString());
    db.prepare('INSERT INTO photos(id,post_id,mime,sha256,original) VALUES(?,?,?,?,?)')
      .run('private-photo', 'pending-post', 'image/png', 'hash', Buffer.from([1, 2, 3]));
    const owner = await sessionFor(db, 'owner-id');
    const other = await sessionFor(db, 'other-id');

    const anonymousPosts = await (await fetch(`${base}/api/posts`)).json();
    assert.ok(anonymousPosts.some((post) => post.id === 'public-post'));
    assert.ok(!anonymousPosts.some((post) => ['pending-post', 'group-post'].includes(post.id)));
    const publicPost = anonymousPosts.find((post) => post.id === 'public-post');
    assert.equal(publicPost.email, undefined);
    assert.equal(publicPost.sessionToken, undefined);
    assert.equal(publicPost.weather, undefined);
    assert.equal(publicPost.reviewNote, '');
    assert.equal(publicPost.authorUsername, 'pengamat-lain');
    assert.equal(publicPost.authorAvatarUrl, 'https://example.test/other.jpg');
    assert.equal(publicPost.commentCount, 1);
    assert.equal(Object.hasOwn(publicPost, 'comments'), false);
    const publicDetail = await fetch(`${base}/api/posts/public-post`);
    assert.equal(publicDetail.status, 200);
    const publicDetailBody = await publicDetail.json();
    assert.equal(publicDetailBody.id, 'public-post');
    assert.equal(publicDetailBody.comments[0].authorUsername, 'pengamat-lain');
    assert.equal(publicDetailBody.comments[0].authorAvatarUrl, 'https://example.test/other.jpg');
    assert.equal((await fetch(`${base}/api/posts/pending-post`)).status, 401);
    assert.equal((await fetch(`${base}/api/posts/pending-post`, { headers: { cookie: other.cookie } })).status, 403);
    assert.equal((await fetch(`${base}/api/posts/pending-post`, { headers: { cookie: owner.cookie } })).status, 200);
    assert.equal((await fetch(`${base}/api/posts/group-post`, { headers: { cookie: other.cookie } })).status, 200);
    assert.equal((await fetch(`${base}/api/photos/private-photo`)).status, 401);
    assert.equal((await fetch(`${base}/api/photos/private-photo`, { headers: { cookie: other.cookie } })).status, 403);
    const ownerPhoto = await fetch(`${base}/api/photos/private-photo`, { headers: { cookie: owner.cookie } });
    assert.equal(ownerPhoto.status, 200);
    assert.match(ownerPhoto.headers.get('cache-control'), /private, no-store/);
    assert.equal((await fetch(`${base}/api/groups/nusantara/posts`)).status, 401);
    assert.equal((await fetch(`${base}/api/groups/nusantara/posts`, { headers: { cookie: other.cookie } })).status, 200);
    const like = await fetch(`${base}/api/posts/pending-post/like`, {
      method: 'POST',
      headers: { cookie: other.cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace', 'x-pfi-csrf': other.csrf },
      body: JSON.stringify({ liked: true }),
    });
    assert.equal(like.status, 403);
  } finally { await context.close(); }
});

test('legacy session repairs CSRF without trusting a forwarded protocol header', async () => {
  const context = await setup(claims());
  const { db, base } = context;
  try {
    db.prepare("INSERT INTO accounts(id,email,name,password,created) VALUES(?,?,?,?,?)")
      .run('legacy-id', 'legacy@example.test', 'Akun Lama', 'old-password-hash', new Date().toISOString());
    const token = await createGoogleSession(sqliteD1Adapter(db), {
      userId: 'legacy-id', lifetimeSeconds: 3600,
    });
    const response = await fetch(`${base}/api/auth/google/session`, {
      headers: { cookie: `pfi_google_session=${token}`, 'x-forwarded-proto': 'https' },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).authenticated, true);
    const csrfCookie = cookieNamed(response, 'pfi_google_csrf');
    const setCookie = cookies(response).find((item) => item.startsWith('pfi_google_csrf='));
    assert.doesNotMatch(setCookie, /; Secure/i);
    const mutation = await fetch(`${base}/api/preferences`, {
      method: 'PUT',
      headers: {
        cookie: `pfi_google_session=${token}; ${csrfCookie}`,
        'content-type': 'application/json', 'x-pfi-request': 'workspace',
        'x-pfi-csrf': csrfCookie.split('=')[1],
      },
      body: JSON.stringify({ theme: 'dark' }),
    });
    assert.equal(mutation.status, 200);
  } finally { await context.close(); }
});

test('legacy Google schema initialization preserves existing accounts and sessions', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`
      CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,created TEXT NOT NULL,whatsapp TEXT NOT NULL DEFAULT '',onboarding_required INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE sessions(token TEXT PRIMARY KEY,user_id TEXT REFERENCES accounts(id),expires INTEGER NOT NULL);
      INSERT INTO accounts(id,email,name,password,created,whatsapp,onboarding_required) VALUES('legacy-id','legacy@example.test','Akun Lama','old-hash','2026-01-01','+628123456789',1);
      INSERT INTO sessions VALUES('old-session','legacy-id',9999999999999);
    `);
    ensureLegacyGoogleSchema(db);
    ensureLegacyGoogleSchema(db);
    const account = db.prepare('SELECT * FROM accounts WHERE id=?').get('legacy-id');
    assert.equal(account.name, 'Akun Lama');
    assert.equal(account.whatsapp, '+628123456789');
    assert.equal(account.onboarding_required, 1);
    assert.equal(db.prepare('SELECT token FROM sessions WHERE user_id=?').get('legacy-id').token, 'old-session');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name LIKE 'google_%'").get().n, 3);
  } finally { db.close(); }
});

test('legacy health reports OAuth readiness instead of always succeeding', async () => {
  const configured = await setup(claims());
  try {
    const response = await fetch(`${configured.base}/api/health`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).authentication, 'google_direct_configured');
  } finally { await configured.close(); }
  const unconfigured = await setup(claims(), { googleClientId: '', googleClientSecret: '', googleRedirectUri: '' });
  try {
    const response = await fetch(`${unconfigured.base}/api/health`);
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.status, 'degraded');
    assert.equal(body.authentication, 'missing_configuration');
    assert.equal(body.schema.ready, true);
  } finally { await unconfigured.close(); }
});

test('legacy leaving a group also removes coordinator privileges', async () => {
  const context = await setup(claims());
  const { db, base } = context;
  try {
    db.prepare("INSERT INTO accounts(id,email,name,password,created) VALUES(?,?,?,?,?)")
      .run('former-id', 'former@example.test', 'Former Coordinator', 'old-hash', new Date().toISOString());
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('nusantara','former-id')").run();
    db.prepare("INSERT INTO group_coordinators(group_id,user_id) VALUES('nusantara','former-id')").run();
    db.prepare("INSERT INTO agendas(id,group_id,title,body,date,location,created_by,created) VALUES(?,?,?,?,?,?,?,?)")
      .run('agenda-old', 'nusantara', 'Agenda lama', 'Isi agenda', '2026-12-20', '', 'former-id', new Date().toISOString());
    const auth = await sessionFor(db, 'former-id');
    const response = await fetch(`${base}/api/groups/nusantara`, {
      method: 'POST',
      headers: {
        cookie: auth.cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace',
        'x-pfi-csrf': auth.csrf,
      },
      body: JSON.stringify({ join: false }),
    });
    assert.equal(response.status, 200);
    assert.equal(db.prepare("SELECT user_id FROM memberships WHERE group_id='nusantara' AND user_id='former-id'").get(), undefined);
    assert.equal(db.prepare("SELECT user_id FROM group_coordinators WHERE group_id='nusantara' AND user_id='former-id'").get(), undefined);
    // Even a stale coordinator row cannot authorize a former member.
    db.prepare("INSERT INTO group_coordinators(group_id,user_id) VALUES('nusantara','former-id')").run();
    const deleted = await fetch(`${base}/api/agendas/agenda-old`, {
      method: 'DELETE',
      headers: {
        cookie: auth.cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace',
        'x-pfi-csrf': auth.csrf,
      },
      body: '{}',
    });
    assert.equal(deleted.status, 403);
  } finally { await context.close(); }
});

test('legacy moderation allows admins and group creation requires reviewer membership', async () => {
  const context = await setup(claims());
  const { db, base } = context;
  try {
    for (const [id, role] of [['admin-id', 'admin'], ['reviewer-id', 'reviewer']]) {
      db.prepare("INSERT INTO accounts(id,email,name,password,role,created) VALUES(?,?,?,?,?,?)")
        .run(id, `${id}@example.test`, id, 'old-hash', role, new Date().toISOString());
    }
    const admin = await sessionFor(db, 'admin-id');
    const reviewer = await sessionFor(db, 'reviewer-id');
    const headers = (auth) => ({
      cookie: auth.cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace',
      'x-pfi-csrf': auth.csrf,
    });
    const moderation = await fetch(`${base}/api/moderation`, { headers: headers(admin) });
    assert.equal(moderation.status, 200);
    const payload = { type: 'diskusi', title: 'Diskusi grup', body: 'Isi diskusi', city: 'Tasik', group: 'nusantara' };
    const denied = await fetch(`${base}/api/posts`, {
      method: 'POST', headers: headers(reviewer), body: JSON.stringify(payload),
    });
    assert.equal(denied.status, 403);
    const allowed = await fetch(`${base}/api/posts`, {
      method: 'POST', headers: headers(admin), body: JSON.stringify(payload),
    });
    assert.equal(allowed.status, 201);
  } finally { await context.close(); }
});

test('legacy onboarding has the same validation, persistence, and private WhatsApp behavior', async () => {
  const context = await setup(claims());
  const { db, base } = context;
  try {
    for (const [id, email, username, required] of [
      ['new-legacy', 'new-legacy@example.test', 'suggested-legacy', 1],
      ['other-legacy', 'other-legacy@example.test', 'taken-legacy', 0],
    ]) {
      db.prepare(`INSERT INTO accounts
        (id,email,name,password,created,username,onboarding_required,whatsapp)
        VALUES (?,?,?,'',?,?,?,?)`)
        .run(id, email, id, new Date().toISOString(), username, required, '');
    }
    db.prepare("INSERT INTO memberships(group_id,user_id) VALUES('nusantara','new-legacy')").run();
    const auth = await sessionFor(db, 'new-legacy');
    const headers = {
      cookie: auth.cookie, 'content-type': 'application/json', 'x-pfi-request': 'workspace',
      'x-pfi-csrf': auth.csrf,
    };
    const update = (body) => fetch(`${base}/api/profile`, {
      method: 'PUT', headers, body: JSON.stringify(body),
    });

    const missing = await update({ name: 'Nama Legacy', username: 'new-legacy-name', whatsapp: '', completeOnboarding: true });
    assert.equal(missing.status, 400);
    assert.equal(db.prepare("SELECT onboarding_required FROM accounts WHERE id='new-legacy'").get().onboarding_required, 1);

    const nullName = await update({ name: null });
    assert.equal(nullName.status, 400);
    const invalidBody = await fetch(`${base}/api/profile`, {
      method: 'PUT', headers, body: 'null',
    });
    assert.equal(invalidBody.status, 400);
    assert.equal(db.prepare("SELECT onboarding_required FROM accounts WHERE id='new-legacy'").get().onboarding_required, 1);

    const duplicate = await update({ name: 'Nama Legacy', username: 'taken-legacy', whatsapp: '+628123456789', completeOnboarding: true });
    assert.equal(duplicate.status, 409);
    assert.equal(db.prepare("SELECT onboarding_required FROM accounts WHERE id='new-legacy'").get().onboarding_required, 1);

    const saved = await update({
      name: 'Nama Legacy', username: 'new-legacy-name', whatsapp: '+62 812-3456-7890',
      org: 'Lembaga Legacy', bio: 'Bio legacy',
      avatarUrl: 'https://example.test/legacy-avatar.jpg', coverTheme: 'rings', completeOnboarding: true,
    });
    assert.equal(saved.status, 200);
    const savedBody = await saved.json();
    assert.equal(savedBody.onboardingRequired, false);
    assert.equal(savedBody.whatsapp, '+62 812-3456-7890');
    assert.equal(savedBody.avatarUrl, 'https://example.test/legacy-avatar.jpg');
    assert.equal(savedBody.coverTheme, 'rings');
    assert.equal(db.prepare("SELECT onboarding_required FROM accounts WHERE id='new-legacy'").get().onboarding_required, 0);

    const partial = await update({ org: 'Lembaga Baru' });
    assert.equal(partial.status, 200);
    const partialBody = await partial.json();
    assert.equal(partialBody.name, 'Nama Legacy');
    assert.equal(partialBody.username, 'new-legacy-name');
    assert.equal(partialBody.whatsapp, '+62 812-3456-7890');
    assert.equal(partialBody.avatarUrl, 'https://example.test/legacy-avatar.jpg');
    assert.equal(partialBody.coverTheme, 'rings');

    const members = await fetch(`${base}/api/groups/nusantara/members`, { headers: { cookie: auth.cookie } });
    assert.equal(members.status, 200);
    const memberBody = await members.json();
    assert.equal(memberBody.members[0].whatsapp, undefined);
    assert.equal(memberBody.members[0].onboardingRequired, undefined);
  } finally { await context.close(); }
});

test('legacy avatar upload stores a validated public image and updates the profile', async () => {
  const context = await setup(claims());
  const { db, base } = context;
  try {
    db.prepare("INSERT INTO accounts(id,email,name,password,created) VALUES(?,?,?,?,?)")
      .run('avatar-user', 'avatar@example.test', 'Pengamat Avatar', 'old-hash', new Date().toISOString());
    const auth = await sessionFor(db, 'avatar-user');
    const bytes = Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1,2,3,4]);
    const upload = (value) => {
      const form = new FormData();
      form.append('avatar', new Blob([value], { type: 'image/png' }), 'avatar.png');
      return fetch(`${base}/api/profile/avatar`, {
        method: 'POST',
        headers: { cookie: auth.cookie, 'x-pfi-request': 'workspace', 'x-pfi-csrf': auth.csrf },
        body: form,
      });
    };
    const response = await upload(bytes);
    assert.equal(response.status, 201, await response.clone().text());
    const body = await response.json();
    assert.match(body.avatarUrl, /^\/api\/avatars\/avatar-user\?v=\d+$/);
    const image = await fetch(`${base}${body.avatarUrl}`);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
    assert.deepEqual(new Uint8Array(await image.arrayBuffer()), bytes);
    const profile = await fetch(`${base}/api/session`, { headers: { cookie: auth.cookie } });
    assert.equal((await profile.json()).account.avatarUrl, '/api/avatars/avatar-user');

    const invalid = await upload(Uint8Array.from([1, 2, 3, 4]));
    assert.equal(invalid.status, 415);
    assert.equal(db.prepare("SELECT mime FROM profile_avatars WHERE user_id='avatar-user'").get().mime, 'image/png');
  } finally { await context.close(); }
});
