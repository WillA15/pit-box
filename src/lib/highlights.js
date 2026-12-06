// Official FORMULA 1 YouTube highlight videos. The IDs live in public/data/highlights.json,
// which scripts/highlights.mjs fills in (run by .github/workflows/highlights.yml). GitHub can run that
// hours late, so the site also asks /api/highlights for the past week's videos.

/** Start looking this long after a session's scheduled start... */
export const CHECK_AFTER_MS = 2 * 60 * 60 * 1000;
/** ...and give up this long after it, if F1 never posts a video. */
export const GIVE_UP_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Link to the official highlights for one session ('gp' or 'sprint').
 * Uses the saved video ID, or searches the F1 channel when there isn't one yet.
 */
export function highlightsUrl(videoId, season, kind, raceName) {
  if (videoId) return `https://www.youtube.com/watch?v=${videoId}`;
  const q = `${kind === 'sprint' ? 'Sprint' : 'Race'} Highlights ${season} ${raceName}`;
  return `https://www.youtube.com/@Formula1/search?query=${encodeURIComponent(q)}`;
}

/** Combine the saved videos with freshly found ones, for one season: { round: { gp, sprint } }. */
export function mergeHighlights(season, ...sets) {
  const out = {};
  for (const set of sets) {
    if (set?.season !== season) continue;
    for (const [round, v] of Object.entries(set.rounds ?? {})) out[round] = { ...out[round], ...v };
  }
  return out;
}

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const core = (name) => norm(name.replace(/grand prix/i, ' '));

/**
 * Does this F1 video title belong to this race and session?
 * Titles look like "Race Highlights | 2026 Sao Paulo Grand Prix". F1's event names don't always
 * match ours (Brazilian -> Sao Paulo, Barcelona -> Barcelona-Catalunya), so the city also counts.
 */
export function matchesHighlight(title, race, kind, season) {
  const m = title.match(/^\s*(Race|Sprint) Highlights\s*\|\s*(\d{4})\s+(.+?)\s*$/i);
  if (!m) return false;
  if (m[1].toLowerCase() !== (kind === 'sprint' ? 'sprint' : 'race')) return false;
  if (Number(m[2]) !== Number(season)) return false;
  const event = core(m[3]);
  const ours = core(race.name);
  return event === ours || event.startsWith(`${ours} `) || event === norm(race.locality ?? '');
}

/** When a session is scheduled to start ('gp' = the race itself). */
export function sessionStart(race, kind) {
  if (kind === 'gp') return race.start;
  return race.sessions?.find((s) => s.name === 'Sprint')?.start ?? null;
}

/** Sessions that are 2h+ past their start, under a week old, and still missing a video. */
export function dueSessions(season, saved, now = new Date()) {
  const due = [];
  for (const race of season.races) {
    for (const kind of race.sprint ? ['sprint', 'gp'] : ['gp']) {
      if (saved?.[race.round]?.[kind]) continue;
      const start = Date.parse(sessionStart(race, kind));
      if (!start) continue;
      const age = now.getTime() - start;
      if (age >= CHECK_AFTER_MS && age <= GIVE_UP_AFTER_MS) due.push({ race, kind });
    }
  }
  return due;
}
