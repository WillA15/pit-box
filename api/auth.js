// /api/auth checks a Google Sign-In ID token with Google and answers with the account's ID and
// first name, plus (when the follows store is set up, see _store.js) a session token so follows
// can sync across devices. The browser keeps the result. Two ways in:
//  - Pop-up sign-in (most browsers): the page POSTs JSON { credential } and gets JSON back.
//  - Redirect sign-in (Safari, whose pop-up blocking can stop Google's window): Google itself
//    POSTs a form { credential, g_csrf_token } here, and we answer with a tiny page that saves
//    the account in the browser and goes back to where the person started.
import { createSession, storeReady } from './_store.js';

const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store'); // never cache anything about an account
  res.end(JSON.stringify(body));
}

function page(res, status, script) {
  res.statusCode = status;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(`<!doctype html><meta charset="utf-8"><title>Signing in · Pit Box</title><p>Signing you in…</p><script>${script}</script>`);
}

// Where to go after a redirect sign-in: what the page saved before leaving, if it's on this site.
const GO_BACK = `var n='/pit-wall';try{var s=sessionStorage.getItem('pitbox.authNext');sessionStorage.removeItem('pitbox.authNext');if(s&&s.charAt(0)==='/'&&s.charAt(1)!=='/')n=s;}catch(e){}`;

function signedInPage(res, profile) {
  // JSON inside a script tag: escape "<" so nothing in a name can close the tag.
  const json = JSON.stringify(JSON.stringify(profile)).replace(/</g, '\\u003c');
  page(res, 200, `${GO_BACK}try{localStorage.setItem('pitbox.session.v2',${json});}catch(e){}location.replace(n);`);
}

function failedPage(res, status) {
  page(res, status, `${GO_BACK}location.replace('/login?error=google&next='+encodeURIComponent(n));`);
}

// Vercel parses JSON and form bodies for us; Vite's dev server doesn't.
async function readBody(req) {
  const form = (req.headers?.['content-type'] ?? '').includes('application/x-www-form-urlencoded');
  if (req.body && typeof req.body === 'object') return { body: req.body, form };
  let raw = typeof req.body === 'string' ? req.body : '';
  if (!raw) {
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 10_000) throw new Error('too_large');
    }
  }
  return { body: form ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw || '{}'), form };
}

function cookie(req, name) {
  const found = (req.headers?.cookie ?? '').split(';').map((c) => c.trim().split('=')).find(([k]) => k === name);
  return found ? decodeURIComponent(found.slice(1).join('=')) : null;
}

/** Ask Google about the token. Resolves with { id, name }, or null if it isn't valid for this site. */
async function checkToken(credential, clientId) {
  // Google checks the token's signature and expiry; we check it was made for this site.
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!r.ok) return null;
  const t = await r.json();
  const fresh = Number(t.exp) * 1000 > Date.now();
  if (t.aud !== clientId || !ISSUERS.has(t.iss) || !fresh || !t.sub) return null;
  return { id: String(t.sub), name: t.given_name || t.name || 'Racer' };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'method_not_allowed' });
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;

  let body;
  let form = false;
  try {
    ({ body, form } = await readBody(req));
  } catch {
    return reply(res, 400, { error: 'bad_request' });
  }
  const fail = (status, error) => (form ? failedPage(res, status) : reply(res, status, { error }));

  if (!clientId) return fail(503, 'not_configured');
  const credential = body?.credential;
  if (typeof credential !== 'string' || !credential) return fail(400, 'bad_request');
  // Redirect sign-in: Google sets the same random value as a cookie and in the form, so a
  // form posted from another site can't sign someone in.
  if (form) {
    const token = cookie(req, 'g_csrf_token');
    if (!token || token !== body.g_csrf_token) return fail(400, 'bad_csrf');
  }

  try {
    const profile = await checkToken(credential, clientId);
    if (!profile) return fail(401, 'invalid_token');
    // With a store set up, also start a session so this account's follows sync across devices.
    if (storeReady()) {
      try { profile.session = await createSession(profile.id); } catch (err) { console.error(err); }
    }
    return form ? signedInPage(res, profile) : reply(res, 200, profile);
  } catch (err) {
    console.error(err);
    return fail(502, 'upstream_failed');
  }
}
