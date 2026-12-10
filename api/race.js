import { getSeasonCached, cacheSecondsFor } from '../src/lib/f1/seasonCache.js';
import { buildRace } from '../src/lib/f1/buildRace.js';
import { unknownStints, tyresMayUpdate } from '../src/lib/f1/stints.js';
import { sendJSON, queryOf } from './_respond.js';

export default async function handler(req, res) {
  const round = Number(queryOf(req).get('round'));
  if (!Number.isInteger(round) || round < 1 || round > 30) {
    return sendJSON(res, 400, { error: 'bad_round' });
  }
  try {
    const season = await getSeasonCached(2026);
    // A round the calendar doesn't have is a plain "not found", not an upstream failure.
    if (!season.races.some((r) => r.round === round)) return sendJSON(res, 404, { error: 'no_such_round' });
    const race = await buildRace(season, round);
    // Missing tyres usually turn up within hours, so don't let the CDN hold on to an incomplete copy.
    const waiting = unknownStints(race) > 0 && tyresMayUpdate(season.races.find((r) => r.round === round));
    sendJSON(res, 200, { ...race, source: 'live' }, { cacheSeconds: waiting ? 300 : cacheSecondsFor(season) });
  } catch (err) {
    console.error(err);
    sendJSON(res, 502, { error: 'upstream_failed' });
  }
}
