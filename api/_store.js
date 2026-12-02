// Tiny server-side store for sign-in sessions and each account's follows, on Upstash Redis
// (added through Vercel's Marketplace, which sets the KV_* variables). Talks to Upstash's REST API
// with fetch, so there's no extra dependency. Files starting with "_" aren't API routes.
import { createHash, randomBytes } from 'node:crypto';

const SESSION_TTL = 180 * 24 * 60 * 60; // seconds: stay signed in for about six months
const MAX_EACH = 60;
const ID_RE = /^[a-z0-9_-]{1,40}$/;

function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/** Is there a store to sync to? Without one, sign-in still works and follows stay in the browser. */
export const storeReady = () => Boolean(config());

async function redis(...command) {
  const c = config();
  if (!c) throw new Error('store_not_configured');
  const r = await fetch(c.url, {
    method: 'POST',
    headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(command),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.error) throw new Error(`store_failed: ${body.error ?? r.status}`);
  return body.result;
}

// Only a hash of the session token is stored, so a leaked database can't be used to sign in.
const sessionKey = (token) => `pitbox:session:${createHash('sha256').update(token).digest('hex')}`;
const followsKey = (accountId) => `pitbox:follows:${accountId}`;

/** Start a session for a Google account. Returns the token the browser keeps. */
export async function createSession(accountId) {
  const token = randomBytes(32).toString('base64url');
  await redis('SET', sessionKey(token), accountId, 'EX', SESSION_TTL);
  return token;
}

/** The account a session token belongs to, or null. */
export async function accountFor(token) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  return (await redis('GET', sessionKey(token))) ?? null;
}

export async function endSession(token) {
  if (typeof token === 'string' && token) await redis('DEL', sessionKey(token));
}

const clean = (list) => (Array.isArray(list) ? [...new Set(list.filter((x) => typeof x === 'string' && ID_RE.test(x)))] : null);

/** Check a follows body from the browser: { drivers: [...], teams: [...] } of plain ids. */
export function validFollows(body) {
  const drivers = clean(body?.drivers);
  const teams = clean(body?.teams);
  if (!drivers || !teams || drivers.length > MAX_EACH || teams.length > MAX_EACH) return null;
  return { drivers, teams };
}

export async function getFollows(accountId) {
  const raw = await redis('GET', followsKey(accountId));
  if (!raw) return null;
  try { return validFollows(JSON.parse(raw)); } catch { return null; }
}

export async function setFollows(accountId, follows) {
  await redis('SET', followsKey(accountId), JSON.stringify({ ...follows, updatedAt: new Date().toISOString() }));
}

/** The bearer token on a request, if any. */
export function bearer(req) {
  const h = req.headers?.authorization ?? '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}
