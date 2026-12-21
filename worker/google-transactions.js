// Storage primitives used by google-auth.js. The HTTP layer sets the browser
// binding in a Secure-on-HTTPS, HttpOnly, SameSite=Lax cookie for login only.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const hash = async value => {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
export function createBrowserBinding() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
const validToken = token => typeof token === 'string' && TOKEN.test(token);

export async function saveGoogleTransaction(db, { state, browserBinding, nonce, verifier, purpose = 'login', userId = null }, now = Math.floor(Date.now() / 1000)) {
  if (![state, browserBinding, nonce, verifier].every(validToken) || purpose !== 'login' || userId !== null ||
      !Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(now + 600)) throw new TypeError('Transaksi Google tidak valid.');
  await db.prepare(`INSERT INTO google_oauth_transactions
    (state_hash,browser_hash,nonce,verifier,purpose,user_id,expires_at) VALUES (?,?,?,?,?,?,?)`)
    .bind(await hash(state), await hash(browserBinding), nonce, verifier, 'login', null, now + 600).run();
}

// DELETE ... RETURNING is atomic: concurrent callbacks cannot both consume a
// transaction. Wrong browser binding must not consume a legitimate transaction.
export async function consumeGoogleTransaction(db, { state, browserBinding }, now = Math.floor(Date.now() / 1000)) {
  if (!validToken(state) || !validToken(browserBinding) || !Number.isSafeInteger(now) || now < 0) return null;
  return await db.prepare(`DELETE FROM google_oauth_transactions
    WHERE state_hash=? AND browser_hash=? AND expires_at>? AND purpose='login'
    RETURNING nonce,verifier,expires_at`)
    .bind(await hash(state), await hash(browserBinding), now).first() || null;
}

export async function deleteExpiredGoogleTransactions(db, now = Math.floor(Date.now() / 1000)) {
  if (!Number.isSafeInteger(now) || now < 0) throw new TypeError('Waktu tidak valid.');
  await db.prepare('DELETE FROM google_oauth_transactions WHERE expires_at<=?').bind(now).run();
}
