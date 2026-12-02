// POST /api/logout with "Authorization: Bearer <session>": ends that sign-in session.
import { bearer, endSession, storeReady } from './_store.js';

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
  try {
    if (storeReady()) await endSession(bearer(req));
  } catch (err) {
    console.error(err);
  }
  res.statusCode = 204;
  res.end();
}
