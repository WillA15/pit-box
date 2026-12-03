// GET /api/calendar: the whole season as a calendar feed to subscribe to (webcal://…/api/calendar).
// Calendar apps re-check it every few hours, so a session that moves updates by itself.
// ?sessions=main for just Qualifying, Sprint and Race; every session (practice too) by default.
import { getSeasonCached } from '../src/lib/f1/seasonCache.js';
import { buildICS } from '../src/lib/ics.js';
import { queryOf } from './_respond.js';

export default async function handler(req, res) {
  const sessions = queryOf(req).get('sessions') === 'main' ? 'main' : 'all';
  try {
    const season = await getSeasonCached(2026);
    res.statusCode = 200;
    res.setHeader('content-type', 'text/calendar; charset=utf-8');
    res.setHeader('content-disposition', 'inline; filename="f1-2026-pit-box.ics"');
    res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.end(buildICS(season.races, { sessions, refreshHours: 6 }));
  } catch (err) {
    console.error(err);
    res.statusCode = 502;
    res.setHeader('cache-control', 'no-store');
    res.end('Calendar unavailable, try again later.');
  }
}
