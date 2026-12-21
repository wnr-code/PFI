// Express <-> Fetch adapter for the shared direct-Google HTTP flow.
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function googleFetchRequest(req) {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost';
  const headers = new Headers();
  for (const name of ['cookie', 'content-type', 'x-pfi-request', 'x-pfi-csrf']) {
    const value = req.headers[name];
    if (value) headers.set(name, Array.isArray(value) ? value.join('; ') : value);
  }
  const method = req.method.toUpperCase();
  const init = { method, headers };
  if (!SAFE_METHODS.has(method)) {
    // The shared guard only needs transport headers. JSON is sufficient for
    // logout; multipart bodies remain untouched by the legacy JSON parser.
    init.body = req.body && typeof req.body === 'object' ? JSON.stringify(req.body) : '{}';
  }
  return new Request(`${protocol}://${host}${req.originalUrl}`, init);
}

function responseCookies(response) {
  if (typeof response.headers.getSetCookie === 'function') return response.headers.getSetCookie();
  const value = response.headers.get('set-cookie') || '';
  return value ? value.split(/,(?=\s*[^;]+=)/) : [];
}

export async function sendGoogleResponse(res, response) {
  res.status(response.status);
  const cookies = responseCookies(response);
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'set-cookie') res.set(key, value);
  });
  if (response.status === 204 || response.status === 302) return res.end();
  const body = Buffer.from(await response.arrayBuffer());
  if (body.length) return res.send(body);
  return res.end();
}
