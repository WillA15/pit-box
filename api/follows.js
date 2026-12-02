// GET /api/follows: the signed-in account's followed drivers and teams.
// PUT /api/follows { drivers, teams }: replace them. Both need "Authorization: Bearer <session>".
// Signing out (ending the session) is POST /api/logout.
import { accountFor, bearer, getFollows, setFollows, storeReady, validFollows } from './_store.js';

function reply(res, status, body) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store'); // per-account data: never cache
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = typeof req.body === 'string' ? req.body : '';
  if (!raw) {
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 20_000) throw new Error('too_large');
    }
  }
  return JSON.parse(raw || '{}');
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'PUT') return reply(res, 405, { error: 'method_not_allowed' });
  if (!storeReady()) return reply(res, 503, { error: 'not_configured' });
  try {
    const account = await accountFor(bearer(req));
    if (!account) return reply(res, 401, { error: 'signed_out' });
    if (req.method === 'GET') {
      const follows = await getFollows(account);
      return reply(res, 200, follows ?? { drivers: [], teams: [], empty: true });
    }
    let follows;
    try { follows = validFollows(await readJson(req)); } catch { follows = null; }
    if (!follows) return reply(res, 400, { error: 'bad_request' });
    await setFollows(account, follows);
    return reply(res, 200, follows);
  } catch (err) {
    console.error(err);
    return reply(res, 502, { error: 'store_failed' });
  }
}
