// GET /api/highlights: highlight videos for the past week's sessions, looked up on YouTube now, so
// a new video is linked within minutes. Older ones are in public/data/highlights.json.
import { getSeasonCached } from '../src/lib/f1/seasonCache.js';
import { findHighlights } from '../src/lib/f1/fetchHighlights.js';
import { dueSessions } from '../src/lib/highlights.js';
import { sendJSON } from './_respond.js';

export default async function handler(req, res) {
  try {
    const season = await getSeasonCached(2026);
    const results = await findHighlights(dueSessions(season, {}), season.season);
    const rounds = {};
    for (const { race, kind, video, error } of results) {
      if (error) console.error(`Highlights R${race.round} ${kind}:`, error);
      if (video) (rounds[race.round] ??= {})[kind] = video.id;
    }
    if (!Object.keys(rounds).length && results.some((r) => r.error)) return sendJSON(res, 502, { error: 'upstream_failed' });
    sendJSON(res, 200, { season: season.season, generatedAt: new Date().toISOString(), rounds }, { cacheSeconds: 300 });
  } catch (err) {
    console.error(err);
    sendJSON(res, 502, { error: 'upstream_failed' });
  }
}
