// Storage primitives for direct Google sessions. google-auth.js provides secure
// cookie transport and session-bound CSRF validation around these functions.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const validToken = value => typeof value === 'string' && TOKEN.test(value);
const validTime = value => Number.isSafeInteger(value) && value >= 0;
const missingCsrfColumn = error => /no such column:\s*csrf_hash|has no column named\s+csrf_hash/i.test(String(error?.message || error || ''));
const hash = async value => {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...digest)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
export const randomGoogleToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
// Repairing a missing CSRF cookie is idempotent across concurrent refreshes.
// The session token is high-entropy and HttpOnly; hashing it with a separate
// context yields a CSRF token without exposing the session token to SPA code.
export const csrfForSession = async token => {
  if (!validToken(token)) throw new TypeError('Token sesi tidak valid.');
  return hash(`pfi-google-csrf:${token}`);
};
const equal = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
};

// Lifetime is an explicit caller decision and limited to at most 24 hours.
// Passing csrfToken stores its hash in addition to the HttpOnly session token.
// Omitting it retains the original primitive API for existing storage tests and
// for sessions created before the CSRF migration; HTTP callers always pass it.
export async function prepareGoogleSessionStatement(db, { userId, lifetimeSeconds, csrfToken }, now = Math.floor(Date.now() / 1000)) {
  if (typeof userId !== 'string' || !userId || !validTime(now) || !Number.isSafeInteger(lifetimeSeconds) || lifetimeSeconds < 1 || lifetimeSeconds > 86400 || !Number.isSafeInteger(now + lifetimeSeconds)) throw new TypeError('Sesi tidak valid.');
  if (csrfToken !== undefined && !validToken(csrfToken)) throw new TypeError('Token CSRF tidak valid.');
  const token = randomGoogleToken();
  const expiresAt = now + lifetimeSeconds;
  const statement = csrfToken === undefined
    ? db.prepare('INSERT INTO google_sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)')
      .bind(await hash(token), userId, now, expiresAt)
    : db.prepare('INSERT INTO google_sessions (token_hash,csrf_hash,user_id,created_at,expires_at) VALUES (?,?,?,?,?)')
      .bind(await hash(token), await hash(csrfToken), userId, now, expiresAt);
  return { token, statement, expiresAt };
}

export async function createGoogleSession(db, options, now = Math.floor(Date.now() / 1000)) {
  const { token, statement } = await prepareGoogleSessionStatement(db, options, now);
  await statement.run();
  return token;
}

export async function findGoogleSession(db, token, now = Math.floor(Date.now() / 1000)) {
  if (!validToken(token) || !validTime(now)) return null;
  return await db.prepare('SELECT user_id,expires_at FROM google_sessions WHERE token_hash=? AND expires_at>?')
    .bind(await hash(token), now).first() || null;
}

export async function findGoogleSessionCsrf(db, token, now = Math.floor(Date.now() / 1000)) {
  if (!validToken(token) || !validTime(now)) return null;
  try {
    return await db.prepare('SELECT csrf_hash FROM google_sessions WHERE token_hash=? AND expires_at>?')
      .bind(await hash(token), now).first() || null;
  } catch (error) {
    // Before migration 0009 there is no hash to compare. The caller can still
    // attempt the additive rotation, which will fail closed if the column is absent.
    if (missingCsrfColumn(error)) return { csrf_hash: null };
    throw error;
  }
}

export async function revokeGoogleSession(db, token) {
  if (!validToken(token)) return;
  await db.prepare('DELETE FROM google_sessions WHERE token_hash=?').bind(await hash(token)).run();
}

export async function deleteExpiredGoogleSessions(db, now = Math.floor(Date.now() / 1000)) {
  if (!validTime(now)) throw new TypeError('Waktu tidak valid.');
  await db.prepare('DELETE FROM google_sessions WHERE expires_at<=?').bind(now).run();
}

// Rotate the CSRF hash for an existing, unexpired session. This lets the
// session endpoint repair a missing/expired CSRF cookie without extending the
// 24-hour session lifetime.
export async function setGoogleSessionCsrf(db, token, csrfToken, now = Math.floor(Date.now() / 1000), expectedCsrfHash = undefined) {
  if (!validToken(token) || !validToken(csrfToken) || !validTime(now)) return false;
  if (expectedCsrfHash !== undefined && expectedCsrfHash !== null && typeof expectedCsrfHash !== 'string') return false;
  const nextCsrfHash = await hash(csrfToken);
  const values = [nextCsrfHash, await hash(token), now];
  let sql = 'UPDATE google_sessions SET csrf_hash=? WHERE token_hash=? AND expires_at>?';
  // Omitting expectedCsrfHash retains the storage primitive's original API.
  // HTTP refresh always supplies it, making concurrent rotations compare-and-swap.
  if (expectedCsrfHash === null) sql += ' AND csrf_hash IS NULL';
  else if (expectedCsrfHash !== undefined) { sql += ' AND csrf_hash=?'; values.push(expectedCsrfHash); }
  const result = await db.prepare(sql).bind(...values).run();
  return result?.meta && Number.isFinite(Number(result.meta.changes))
    ? Number(result.meta.changes) > 0 : Boolean(result?.success);
}

export async function validateGoogleCsrf(db, token, csrfToken, now = Math.floor(Date.now() / 1000)) {
  if (!validToken(token) || !validToken(csrfToken) || !validTime(now)) return false;
  let row;
  try {
    row = await db.prepare('SELECT csrf_hash FROM google_sessions WHERE token_hash=? AND expires_at>?')
      .bind(await hash(token), now).first();
  } catch (error) {
    // A pre-0009 database has no CSRF column. It must be migrated/rotated by
    // the session endpoint rather than silently accepting an unsafe request.
    if (/no such column|has no column named/i.test(String(error?.message || error))) return false;
    throw error;
  }
  if (!row?.csrf_hash) return false;
  return equal(row.csrf_hash, await hash(csrfToken));
}
