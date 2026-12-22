// OIDC primitives used by the HTTP flow in google-auth.js.
// Google OpenID Connect: https://developers.google.com/identity/openid-connect/openid-connect
import { createRemoteJWKSet, jwtVerify } from 'jose';

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const GOOGLE_AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const randomValue = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');

// Store these values server-side, bind the transaction to the initiating
// browser, expire it promptly, and consume it once before using a callback.
// Generating them alone does NOT implement a secure OAuth flow.
export async function createGoogleTransaction({ clientId, redirectUri }) {
  if (typeof clientId !== 'string' || !clientId.trim()) throw new TypeError('Google client ID diperlukan.');
  let redirect;
  try { redirect = new URL(redirectUri); } catch { throw new TypeError('Redirect URI tidak valid.'); }
  if (redirect.protocol !== 'https:' || redirect.username || redirect.password || redirect.search || redirect.hash || redirect.pathname !== '/api/auth/google/callback') {
    throw new TypeError('Redirect URI Google harus HTTPS dan menggunakan path callback yang ditentukan.');
  }
  const state = randomValue(), nonce = randomValue(), verifier = randomValue();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const authorizationUrl = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
  authorizationUrl.search = new URLSearchParams({
    client_id: clientId.trim(), redirect_uri: redirect.href, response_type: 'code', scope: 'openid email profile',
    state, nonce, code_challenge: base64url(new Uint8Array(digest)), code_challenge_method: 'S256', prompt: 'select_account',
  }).toString();
  return { state, nonce, verifier, authorizationUrl: authorizationUrl.href };
}

// `keySet` permits a local test JWKS only; production callers must use the
// default hard-coded Google JWKS, never a key URL from a request or token.
export async function verifyGoogleIdToken(token, { clientId, nonce }, keySet = GOOGLE_JWKS) {
  if (typeof token !== 'string' || !token || typeof clientId !== 'string' || !clientId.trim() || typeof nonce !== 'string' || !nonce) {
    throw new TypeError('Token, client ID dan nonce diperlukan.');
  }
  const { payload } = await jwtVerify(token, keySet, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: clientId.trim(), algorithms: ['RS256'],
    requiredClaims: ['iss', 'sub', 'aud', 'exp', 'iat', 'nonce'],
    maxTokenAge: '15m', clockTolerance: 30,
  });
  if (payload.nonce !== nonce || typeof payload.sub !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(payload.sub)) throw new Error('Identitas Google tidak valid.');
  // Google requires azp to identify this client when multiple audiences occur.
  if ((Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== clientId.trim()) || (payload.azp != null && payload.azp !== clientId.trim())) throw new Error('Authorized party tidak valid.');
  if (typeof payload.email !== 'string' || !payload.email || payload.email_verified !== true) throw new Error('Email Google terverifikasi diperlukan.');
  return { provider: 'google', subject: payload.sub, email: payload.email, name: typeof payload.name === 'string' ? payload.name : '', picture: typeof payload.picture === 'string' ? payload.picture : '' };
}

const SAFE_PROVIDER_ERRORS = new Set([
  'invalid_request', 'invalid_client', 'invalid_grant', 'unauthorized_client',
  'redirect_uri_mismatch', 'access_denied', 'unsupported_response_type',
  'invalid_scope', 'server_error', 'temporarily_unavailable',
  'network_error', 'invalid_response', 'unknown',
]);
const SAFE_DIAGNOSTIC_CODES = new Set([
  'UNKNOWN', 'GOOGLE_CODE_EXCHANGE_FAILED', 'GOOGLE_ID_TOKEN_VERIFICATION_FAILED',
  'GOOGLE_IDENTITY_INVALID',
]);

function exchangeError(providerCode = 'unknown', status) {
  const error = new Error('Pertukaran kode Google gagal.');
  error.code = 'GOOGLE_CODE_EXCHANGE_FAILED';
  error.providerCode = SAFE_PROVIDER_ERRORS.has(providerCode) ? providerCode : 'unknown';
  if (Number.isInteger(status) && status >= 100 && status <= 599) error.status = status;
  return error;
}

async function providerErrorCode(response) {
  try {
    const data = await response.json();
    return SAFE_PROVIDER_ERRORS.has(data?.error) ? data.error : 'unknown';
  } catch {
    return 'unknown';
  }
}

// Only allowlisted, non-secret diagnostics are safe to expose or log. Never
// log provider response bodies, authorization codes, client secrets, or tokens.
export function googleErrorDiagnostics(error) {
  const code = SAFE_DIAGNOSTIC_CODES.has(error?.code) ? error.code : 'UNKNOWN';
  const providerCode = SAFE_PROVIDER_ERRORS.has(error?.providerCode) ? error.providerCode : 'unknown';
  const status = Number.isInteger(error?.status) && error.status >= 100 && error.status <= 599 ? error.status : undefined;
  return { code, providerCode, ...(status ? { status } : {}) };
}

// Code exchange is deliberately not an endpoint. The callback must consume a
// browser-bound transaction before invoking it. Never log the response or code.
export async function exchangeGoogleCode({ code, verifier, clientId, clientSecret, redirectUri }, fetchImpl = fetch) {
  if (typeof code !== 'string' || !code || code.length > 4096 ||
      typeof verifier !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(verifier) ||
      typeof clientId !== 'string' || !clientId.trim() || typeof clientSecret !== 'string' || !clientSecret.trim()) {
    throw new TypeError('Parameter pertukaran Google tidak valid.');
  }
  let redirect;
  try { redirect = new URL(redirectUri); } catch { throw new TypeError('Redirect URI tidak valid.'); }
  if (redirect.protocol !== 'https:' || redirect.username || redirect.password || redirect.search || redirect.hash || redirect.pathname !== '/api/auth/google/callback') {
    throw new TypeError('Redirect URI Google tidak valid.');
  }
  let response;
  try {
    response = await fetchImpl('https://oauth2.googleapis.com/token', {
      // Cloudflare Workers supports follow/manual, not error. Manual mode also
      // prevents OAuth credentials from being forwarded to a redirect target.
      method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
      body: new URLSearchParams({ code, client_id: clientId.trim(), client_secret: clientSecret, redirect_uri: redirect.href, grant_type: 'authorization_code', code_verifier: verifier }).toString(),
    });
  } catch {
    throw exchangeError('network_error');
  }
  if (response.status >= 300 && response.status < 400) throw exchangeError('invalid_response', response.status);
  if (!response.ok) throw exchangeError(await providerErrorCode(response), response.status);
  let data;
  try { data = await response.json(); } catch { throw exchangeError('invalid_response', response.status); }
  if (typeof data?.id_token !== 'string' || !data.id_token) throw exchangeError('invalid_response', response.status);
  // Access/refresh tokens are intentionally not returned or persisted.
  return data.id_token;
}
