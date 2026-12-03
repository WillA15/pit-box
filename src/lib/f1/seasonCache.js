import { buildSeason } from './buildSeason.js';
import { weekendActive } from '../schedule.js';

// Keeps a built season in memory for warm serverless instances (and the dev server): an hour
// normally, five minutes during a race weekend so new session results show up quickly.
const TTL_MS = 60 * 60 * 1000;
const WEEKEND_TTL_MS = 5 * 60 * 1000;
let cached = null;

export async function getSeasonCached(season = 2026) {
  if (cached && cached.season === season && Date.now() - cached.at < cached.ttl) return cached.promise;
  const promise = buildSeason(season);
  const entry = { season, at: Date.now(), promise, ttl: WEEKEND_TTL_MS };
  cached = entry;
  promise.then(
    (s) => { entry.ttl = weekendActive(s.races) ? WEEKEND_TTL_MS : TTL_MS; },
    () => { if (cached === entry) cached = null; },
  );
  return promise;
}

/** How long the CDN may keep season-based answers (seconds). */
export const cacheSecondsFor = (season) => (weekendActive(season.races) ? 300 : 3600);
