// POST /api/auth { credential }: checks a Google Sign-In ID token with Google and answers with
// the account's ID and first name. Nothing is stored here; the browser keeps the result.
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store'); // never cache anything about an account
  res.end(JSON.stringify(body));
}

// Vercel parses JSON bodies for us; Vite's dev server doesn't.
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) throw new Error('too_large');
  }
  return JSON.parse(raw || '{}');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'method_not_allowed' });
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) return reply(res, 503, { error: 'not_configured' });

  let credential;
  try {
    ({ credential } = await readBody(req));
  } catch {
    return reply(res, 400, { error: 'bad_request' });
  }
  if (typeof credential !== 'string' || !credential) return reply(res, 400, { error: 'bad_request' });

  try {
    // Google checks the token's signature and expiry; we check it was made for this site.
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!r.ok) return reply(res, 401, { error: 'invalid_token' });
    const t = await r.json();
    const fresh = Number(t.exp) * 1000 > Date.now();
    if (t.aud !== clientId || !ISSUERS.has(t.iss) || !fresh || !t.sub) return reply(res, 401, { error: 'invalid_token' });
    return reply(res, 200, { id: String(t.sub), name: t.given_name || t.name || 'Racer' });
  } catch (err) {
    console.error(err);
    return reply(res, 502, { error: 'upstream_failed' });
  }
}
