// HTTP layer for direct Google sign-in. This module uses browser-bound OAuth
// transactions and never merges accounts by email.
import {
  createGoogleTransaction, verifyGoogleIdToken, exchangeGoogleCode, googleErrorDiagnostics,
} from './google-identity.js';
import {
  saveGoogleTransaction, consumeGoogleTransaction, deleteExpiredGoogleTransactions,
  createBrowserBinding, hash,
} from './google-transactions.js';
import {
  findGoogleSession, prepareGoogleSessionStatement, revokeGoogleSession,
  randomGoogleToken, setGoogleSessionCsrf, validateGoogleCsrf, findGoogleSessionCsrf, csrfForSession,
} from './google-sessions.js';
import { getLinkedGoogleUserId } from './google-links.js';
import { ensureUserSchema, usernameBase, usernameCandidate } from './user-schema.js';

export const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';
export const GOOGLE_COOKIE_NAMES = Object.freeze({
  browser: 'pfi_google_browser',
  session: 'pfi_google_session',
  csrf: 'pfi_google_csrf',
});
const SESSION_MAX_AGE = 86400; // hard cap: 24 hours
const BROWSER_MAX_AGE = 600; // OAuth transaction lifetime
const MAX_PENDING_PER_BROWSER = 5;
const VALID_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const missingGoogleSchema = (error) => /no such table:\s*(?:main\.)?google_(?:sessions|oauth_transactions|identity_links)|no such column:\s*csrf_hash|has no column named\s+csrf_hash/i.test(String(error?.message || error || ''));

function validRedirectUri(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && url.pathname === GOOGLE_CALLBACK_PATH) return url.href;
  } catch { /* invalid configuration is handled as an auth error */ }
  return null;
}

export function googleConfig(env = {}) {
  const clientId = String(env.GOOGLE_CLIENT_ID || '').trim();
  const secret = String(env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = validRedirectUri(env.GOOGLE_REDIRECT_URI);
  const clientConfigured = Boolean(clientId && secret);
  return {
    clientId,
    secret,
    redirectUri,
    clientConfigured,
    configured: clientConfigured && Boolean(redirectUri),
  };
}

function isSecure(request) {
  // x-forwarded-proto is client-controlled and must never decide whether a
  // credential cookie is Secure. The Worker runtime URL is the trust boundary;
  // local HTTP smoke consequently uses non-Secure cookies, never production.
  return new URL(request.url).protocol === 'https:';
}

function cookieString(name, value, maxAge, request, { httpOnly = true } = {}) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'SameSite=Lax',
  ];
  if (httpOnly) parts.push('HttpOnly');
  if (isSecure(request)) parts.push('Secure');
  return parts.join('; ');
}

function clearCookie(name, request, options) {
  return cookieString(name, '', 0, request, options);
}

function getCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1 || part.slice(0, index).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(index + 1).trim()); } catch { return null; }
  }
  return null;
}

function redirect(location, headers = new Headers()) {
  headers.set('Location', location);
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(null, { status: 302, headers });
}

// Clear every browser credential after a permanent self-delete. The server-side
// sessions are deleted in the same transaction as the account; these headers
// also prevent an old cookie from being reused by the next login flow.
export function clearGoogleAuthCookies(request) {
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.session, request));
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.csrf, request, { httpOnly: false }));
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.browser, request));
  return headers;
}

function json(data, status = 200, headers = new Headers()) {
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  return new Response(JSON.stringify(data), { status, headers });
}

function authError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function callbackError(code, request) {
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.browser, request));
  return redirect(`/?auth_error=${code}`, headers);
}

function redirectUriFor(_request, env) {
  // Never derive an OAuth callback from a request Host/origin. The configured
  // callback is part of the OAuth client trust boundary and must be explicit.
  return googleConfig(env).redirectUri;
}

function normalizedClaims(claims) {
  if (!claims || claims.provider !== 'google' || typeof claims.subject !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(claims.subject) ||
      typeof claims.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claims.email) || claims.email.length > 254) {
    throw authError('GOOGLE_IDENTITY_INVALID');
  }
  let picture = '';
  if (typeof claims.picture === 'string' && claims.picture.length <= 1000) {
    try {
      const url = new URL(claims.picture);
      if (url.protocol === 'https:' && !url.username && !url.password) picture = url.href;
    } catch { /* an absent/invalid avatar is not an identity failure */ }
  }
  const email = claims.email.trim().toLowerCase();
  const name = typeof claims.name === 'string' && claims.name.trim()
    ? claims.name.trim().slice(0, 80) : email;
  return { subject: claims.subject, email, name, picture };
}

function databaseAuthError(error) {
  const message = String(error?.message || error || '');
  if (/UNIQUE constraint failed:\s*users\.email/i.test(message)) return authError('GOOGLE_EMAIL_CONFLICT');
  if (/UNIQUE constraint failed:\s*(?:users\.id|google_identity_links)/i.test(message) || /FOREIGN KEY constraint failed/i.test(message)) return authError('GOOGLE_LINK_CONFLICT');
  if (/UNIQUE constraint failed:\s*google_sessions\.token_hash/i.test(message)) return authError('GOOGLE_SESSION_FAILED');
  return error;
}

function isUsernameConflict(error) {
  const message = String(error?.message || error || '');
  return /UNIQUE constraint failed:\s*(?:users\.)?username/i.test(message) || /users_username_unique/i.test(message);
}

// Prepare and commit the identity changes and the replacement session in one
// D1 transaction. In particular, a username collision or a session insert
// failure must not leave a new user/link behind or revoke the previous session.
// The caller supplies a session-statement factory because the application user
// ID is resolved by this function first.
async function commitGoogleIdentity(db, {
  subject, claims, prepareSessionStatements,
}) {
  const linked = await getLinkedGoogleUserId(db, subject);
  let userId = linked;
  let user = null;
  let newUser = false;

  if (linked) {
    user = await db.prepare('SELECT id,username,name,email,onboarding_required FROM users WHERE id=?').bind(userId).first();
    if (!user) throw authError('GOOGLE_LINK_INVALID');
  } else {
    // SQLite's legacy UNIQUE(email) is case-sensitive. Detect case variants,
    // but only to refuse provisioning; never select or merge that existing row.
    const existingEmail = await db.prepare('SELECT id FROM users WHERE lower(email)=lower(?) LIMIT 1')
      .bind(claims.email).first();
    if (existingEmail) throw authError('GOOGLE_EMAIL_CONFLICT');
    // A missing link plus an existing deterministic ID is a conflict, not
    // proof of ownership. The unique constraints in the batch enforce this
    // again if another callback wins the race.
    userId = `google-${await hash(subject)}`;
    newUser = true;
  }

  let sessionStatements;
  try {
    sessionStatements = await prepareSessionStatements(userId);
  } catch (error) {
    if (missingGoogleSchema(error)) throw error;
    throw authError('GOOGLE_SESSION_FAILED');
  }
  if (typeof db.batch !== 'function') throw authError('GOOGLE_SESSION_FAILED');

  const base = usernameBase(user?.name || user?.email || claims.name || claims.email);
  for (let suffix = 1; suffix <= 9999; suffix += 1) {
    const candidate = usernameCandidate(base, suffix);
    const statements = [];
    if (newUser) {
      statements.unshift(db.prepare(`INSERT INTO users (id,email,name,avatar_url,username,created,onboarding_required)
        VALUES (?,?,?,?,?,datetime('now'),1)`)
        .bind(userId, claims.email, claims.name, claims.picture, candidate));
      statements.push(db.prepare('INSERT INTO google_identity_links (google_sub,user_id) VALUES (?,?)')
        .bind(subject, userId));
    } else if (!user.username) {
      statements.push(db.prepare("UPDATE users SET username=?,updated=datetime('now') WHERE id=? AND username=''")
        .bind(candidate, userId));
    }
    statements.push(...sessionStatements);
    try {
      await db.batch(statements);
      return {
        userId,
        isNewUser: newUser,
        onboardingRequired: newUser || Boolean(user?.onboarding_required),
      };
    } catch (error) {
      // A failed D1 batch is rolled back, so another username candidate can be
      // tried without retaining a partial user, link, or session.
      if (isUsernameConflict(error)) continue;
      throw databaseAuthError(error);
    }
  }
  throw authError('GOOGLE_PROFILE_CONFLICT');
}

function browserBindingFor(request) {
  const existing = getCookie(request, GOOGLE_COOKIE_NAMES.browser);
  return existing && VALID_TOKEN.test(existing) ? existing : createBrowserBinding();
}

async function checkPendingLimit(db, browserBinding, now) {
  await deleteExpiredGoogleTransactions(db, now);
  const row = await db.prepare('SELECT COUNT(*) AS n FROM google_oauth_transactions WHERE browser_hash = ? AND expires_at > ?')
    .bind(await hash(browserBinding), now).first();
  return Number(row?.n || 0) < MAX_PENDING_PER_BROWSER;
}

// GET /api/auth/google/start. The browser cookie and single-use state bind the
// callback to the initiating browser.
export async function beginGoogleLogin(request, env, { now = Math.floor(Date.now() / 1000) } = {}) {
  const cfg = googleConfig(env);
  if (!cfg.clientConfigured) return callbackError('google_belum_dikonfigurasi', request);
  const redirectUri = redirectUriFor(request, env);
  if (!redirectUri) return callbackError('callback_tidak_valid', request);
  const db = env.falaq;
  const browserBinding = browserBindingFor(request);
  let transaction;
  try {
    if (!await checkPendingLimit(db, browserBinding, now)) return callbackError('terlalu_banyak_percobaan', request);
    transaction = await createGoogleTransaction({ clientId: cfg.clientId, redirectUri });
    await saveGoogleTransaction(db, {
      state: transaction.state, browserBinding, nonce: transaction.nonce,
      verifier: transaction.verifier,
    }, now);
  } catch (error) {
    if (missingGoogleSchema(error)) return callbackError('google_migration_required', request);
    throw error;
  }
  const headers = new Headers();
  headers.append('Set-Cookie', cookieString(GOOGLE_COOKIE_NAMES.browser, browserBinding, BROWSER_MAX_AGE, request));
  return redirect(transaction.authorizationUrl, headers);
}

// GET /api/auth/google/callback. The transaction is consumed atomically before
// the code is exchanged, so concurrent callbacks cannot both create a session.
export async function googleCallback(request, env, dependencies = {}) {
  const {
    verifyFn = verifyGoogleIdToken,
    exchangeFn = exchangeGoogleCode,
    provisionIdentity = null,
  } = dependencies;
  const url = new URL(request.url);
  const callbackProviderError = url.searchParams.get('error');
  if (callbackProviderError) {
    const diagnostic = googleErrorDiagnostics({ providerCode: callbackProviderError });
    if (diagnostic.providerCode === 'access_denied') return callbackError('google_dibatalkan', request);
    if (diagnostic.providerCode !== 'unknown') return callbackError(diagnostic.providerCode, request);
    return callbackError('google_dibatalkan', request);
  }
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state) return callbackError('parameter_tidak_lengkap', request);
  const cfg = googleConfig(env);
  if (!cfg.clientConfigured) return callbackError('google_belum_dikonfigurasi', request);
  const redirectUri = redirectUriFor(request, env);
  if (!redirectUri) return callbackError('callback_tidak_valid', request);
  const browserBinding = getCookie(request, GOOGLE_COOKIE_NAMES.browser);
  if (!browserBinding || !VALID_TOKEN.test(browserBinding)) return callbackError('browser_tidak_cocok', request);
  let transaction;
  try { transaction = await consumeGoogleTransaction(env.falaq, { state, browserBinding }); }
  catch (error) {
    if (missingGoogleSchema(error)) return callbackError('google_migration_required', request);
    throw error;
  }
  if (!transaction) return callbackError('sesi_kedaluwarsa', request);

  let idToken;
  try {
    idToken = await exchangeFn({
      code, verifier: transaction.verifier, clientId: cfg.clientId,
      clientSecret: cfg.secret, redirectUri,
    });
  } catch (error) {
    const diagnostic = { ...googleErrorDiagnostics(error), code: 'GOOGLE_CODE_EXCHANGE_FAILED' };
    console.warn('PFI Google code exchange failed', diagnostic);
    if (diagnostic.providerCode !== 'unknown' && diagnostic.providerCode !== 'access_denied') {
      return callbackError(diagnostic.providerCode, request);
    }
    return callbackError('google_code_exchange_failed', request);
  }

  let claims;
  try {
    claims = normalizedClaims(await verifyFn(idToken, { clientId: cfg.clientId, nonce: transaction.nonce }));
  } catch (error) {
    console.warn('PFI Google ID token verification failed', {
      ...googleErrorDiagnostics(error), code: 'GOOGLE_ID_TOKEN_VERIFICATION_FAILED',
    });
    return callbackError('identitas_tidak_valid', request);
  }

  let sessionToken;
  let identityResult = null;
  const csrfToken = randomGoogleToken();
  const now = Math.floor(Date.now() / 1000);
  const oldToken = getCookie(request, GOOGLE_COOKIE_NAMES.session);
  try {
    const prepareSessionStatements = async (userId) => {
      const prepared = await prepareGoogleSessionStatement(env.falaq, {
        userId, lifetimeSeconds: SESSION_MAX_AGE, csrfToken,
      }, now);
      sessionToken = prepared.token;
      const statements = [];
      if (oldToken && VALID_TOKEN.test(oldToken)) {
        statements.push(env.falaq.prepare('DELETE FROM google_sessions WHERE token_hash=?')
          .bind(await hash(oldToken)));
      }
      statements.push(env.falaq.prepare('DELETE FROM google_sessions WHERE expires_at<=?').bind(now));
      statements.push(prepared.statement);
      return statements;
    };
    if (provisionIdentity) {
      // A storage-specific host (for example the legacy SQLite server) can
      // provision its own account table while reusing the same verified OAuth,
      // session, cookie, and CSRF flow. It must never merge accounts by email.
      identityResult = await provisionIdentity({ subject: claims.subject, claims, prepareSessionStatements });
    } else {
      await ensureUserSchema(env.falaq);
      identityResult = await commitGoogleIdentity(env.falaq, {
        subject: claims.subject, claims, prepareSessionStatements,
      });
    }
    if (!sessionToken) throw authError('GOOGLE_SESSION_FAILED');
  } catch (error) {
    if (error?.code === 'GOOGLE_SESSION_FAILED') return callbackError('sesi_gagal_dibuat', request);
    if (missingGoogleSchema(error)) return callbackError('google_migration_required', request);
    if (/google_sessions/i.test(String(error?.message || error || ''))) return callbackError('sesi_gagal_dibuat', request);

    if (error?.code === 'GOOGLE_EMAIL_CONFLICT') return callbackError('akun_email_sudah_terpakai', request);
    if (error?.code === 'GOOGLE_LINK_CONFLICT') return callbackError('akun_google_sudah_terhubung', request);
    if (error?.code === 'GOOGLE_LINK_INVALID') return callbackError('sesi_google_tidak_valid', request);
    return callbackError('akun_gagal_dibuat', request);
  }
  const headers = new Headers();
  headers.append('Set-Cookie', cookieString(GOOGLE_COOKIE_NAMES.session, sessionToken, SESSION_MAX_AGE, request));
  // The CSRF cookie must be readable by the same-origin SPA; the session cookie
  // remains HttpOnly and the server stores only a hash of this CSRF token.
  headers.append('Set-Cookie', cookieString(GOOGLE_COOKIE_NAMES.csrf, csrfToken, SESSION_MAX_AGE, request, { httpOnly: false }));
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.browser, request));
  // The persisted flag, rather than a browser-only first-login marker, decides
  // the destination. An unfinished account still needs onboarding after a
  // later login; a linked, completed account goes straight back to the app.
  const onboardingRequired = Boolean(identityResult && typeof identityResult === 'object' && identityResult.onboardingRequired);
  headers.set('Location', onboardingRequired ? '/onboarding?masuk=1' : '/?masuk=1');
  headers.set('Cache-Control', 'no-store');
  headers.set('Referrer-Policy', 'no-referrer');
  return new Response(null, { status: 302, headers });
}

// Return whether a cookie-authenticated unsafe request has a valid, session-
// bound CSRF token. Authorization headers never bypass cookie validation.
export async function guardGoogleCsrf(request, env) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return null;
  const token = getCookie(request, GOOGLE_COOKIE_NAMES.session);
  if (!token) return null;
  let session;
  try { session = await findGoogleSession(env.falaq, token); }
  catch (error) {
    if (missingGoogleSchema(error)) return json({ error: 'Penyimpanan sesi Google belum dimigrasi.', code: 'GOOGLE_SCHEMA_MISSING' }, 503);
    throw error;
  }
  if (!session) return null;
  const cookieToken = getCookie(request, GOOGLE_COOKIE_NAMES.csrf);
  const headerToken = request.headers.get('x-pfi-csrf');
  if (!cookieToken || !headerToken || cookieToken !== headerToken || !await validateGoogleCsrf(env.falaq, token, headerToken)) {
    return json({ error: 'Sesi aman tidak dapat diverifikasi. Muat ulang halaman dan coba lagi.', code: 'CSRF_FAILED' }, 403);
  }
  return null;
}

// GET /api/auth/google/session. It does not extend the 24-hour lifetime; it
// refreshes the client-visible authentication state and repairs CSRF cookies.
export async function googleSession(request, env) {
  const token = getCookie(request, GOOGLE_COOKIE_NAMES.session);
  if (!token) return json({ authenticated: false, account: null });
  const headers = new Headers();
  let session;
  try { session = await findGoogleSession(env.falaq, token); }
  catch (error) {
    if (!missingGoogleSchema(error)) throw error;
    headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.session, request));
    headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.csrf, request, { httpOnly: false }));
    return json({ authenticated: false, account: null, error: 'Penyimpanan sesi Google belum dimigrasi.' }, 503, headers);
  }
  if (!session) {
    headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.session, request));
    headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.csrf, request, { httpOnly: false }));
    return json({ authenticated: false, account: null }, 200, headers);
  }
  let csrfToken = getCookie(request, GOOGLE_COOKIE_NAMES.csrf);
  if (!csrfToken || !await validateGoogleCsrf(env.falaq, token, csrfToken)) {
    // All concurrent repairs derive the same value for this session, so a
    // delayed response cannot restore an older CSRF cookie.
    csrfToken = await csrfForSession(token);
    let expectedCsrfHash;
    try {
      const current = await findGoogleSessionCsrf(env.falaq, token);
      if (!current) {
        headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.session, request));
        headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.csrf, request, { httpOnly: false }));
        return json({ authenticated: false, account: null }, 200, headers);
      }
      expectedCsrfHash = current.csrf_hash ?? null;
    } catch (error) {
      if (!missingGoogleSchema(error)) throw error;
      return json({ authenticated: false, account: null, error: 'Penyimpanan sesi Google belum dimigrasi.' }, 503, headers);
    }
    let rotated = false;
    try { rotated = await setGoogleSessionCsrf(env.falaq, token, csrfToken, Math.floor(Date.now() / 1000), expectedCsrfHash); }
    catch (error) {
      if (!/no such column|has no column named/i.test(String(error?.message || error))) throw error;
      return json({ authenticated: false, account: null, error: 'Penyimpanan sesi Google belum dimigrasi.' }, 503, headers);
    }
    if (!rotated) {
      // Another refresh may have rotated the hash first. Do not overwrite its
      // cookie with this losing token; re-check expiry before reporting success.
      const currentSession = await findGoogleSession(env.falaq, token);
      if (!currentSession) {
        headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.session, request));
        headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.csrf, request, { httpOnly: false }));
        return json({ authenticated: false, account: null }, 200, headers);
      }
      headers.set('Vary', 'Cookie');
      try {
        const currentCsrf = await findGoogleSessionCsrf(env.falaq, token);
        // A concurrent repair may have committed the same deterministic hash.
        // Reuse that validated value for this browser without another CAS write.
        if (currentCsrf?.csrf_hash === await hash(csrfToken)) {
          headers.append('Set-Cookie', cookieString(GOOGLE_COOKIE_NAMES.csrf, csrfToken, SESSION_MAX_AGE, request, { httpOnly: false }));
        }
      } catch (error) {
        if (!missingGoogleSchema(error)) throw error;
        return json({ authenticated: false, account: null, error: 'Penyimpanan sesi Google belum dimigrasi.' }, 503, headers);
      }
      return json({ authenticated: true, expiresAt: currentSession.expires_at }, 200, headers);
    }
    headers.append('Set-Cookie', cookieString(GOOGLE_COOKIE_NAMES.csrf, csrfToken, SESSION_MAX_AGE, request, { httpOnly: false }));
  }
  headers.set('Vary', 'Cookie');
  return json({ authenticated: true, expiresAt: session.expires_at }, 200, headers);
}

// POST /api/auth/google/logout. Revoke the server-side session as well as
// clearing all browser cookies, so a copied cookie cannot be reused.
export async function googleLogout(request, env) {
  if (request.headers.get('x-pfi-request') !== 'workspace') return json({ error: 'Permintaan tidak sah.', code: 'CSRF_FAILED' }, 403);
  const token = getCookie(request, GOOGLE_COOKIE_NAMES.session);
  if (token) {
    const session = await findGoogleSession(env.falaq, token);
    const csrfToken = getCookie(request, GOOGLE_COOKIE_NAMES.csrf);
    const headerToken = request.headers.get('x-pfi-csrf');
    if (session && (!csrfToken || !headerToken || csrfToken !== headerToken || !await validateGoogleCsrf(env.falaq, token, headerToken))) {
      return json({ error: 'Sesi aman tidak dapat diverifikasi.', code: 'CSRF_FAILED' }, 403);
    }
    await revokeGoogleSession(env.falaq, token);
  }
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.session, request));
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.csrf, request, { httpOnly: false }));
  headers.append('Set-Cookie', clearCookie(GOOGLE_COOKIE_NAMES.browser, request));
  return json({ ok: true }, 200, headers);
}

export async function findGoogleSessionUser(request, env) {
  const token = getCookie(request, GOOGLE_COOKIE_NAMES.session);
  if (!token) return null;
  try {
    const session = await findGoogleSession(env.falaq, token);
    return session ? { id: session.user_id, expiresAt: session.expires_at } : null;
  } catch (error) {
    // During rollback or before 0008 is applied, an old cookie must not break
    // public application pages. It simply is not an authenticated session.
    if (missingGoogleSchema(error)) return null;
    throw error;
  }
}

export function isGoogleConfigured(env) {
  return googleConfig(env).configured;
}
