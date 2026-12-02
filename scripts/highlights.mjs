// Finds official FORMULA 1 highlight videos on YouTube and saves their IDs to
// public/data/highlights.json. Only looks for sessions that started 6+ hours ago (and less than
// a week ago) and don't have a video yet, so most runs finish instantly without any requests.
//   node scripts/highlights.mjs            -> check due sessions
//   node scripts/highlights.mjs --now=2026-12-06T19:00:00Z   -> pretend it's that time (testing)
// Uses only Node built-ins so the hourly GitHub Action can skip `npm ci`.
import { readFile, writeFile } from 'node:fs/promises';
import { dueSessions, matchesHighlight } from '../src/lib/highlights.js';

const DATA = new URL('../public/data/', import.meta.url);
const nowArg = process.argv.find((a) => a.startsWith('--now='));
const now = nowArg ? new Date(nowArg.slice(6)) : new Date();

const season = JSON.parse(await readFile(new URL('season.json', DATA), 'utf8'));
const file = new URL('highlights.json', DATA);
let saved = { season: season.season, rounds: {} };
try { saved = JSON.parse(await readFile(file, 'utf8')); } catch { /* first run */ }
if (saved.season !== season.season) saved = { season: season.season, rounds: {} };

const due = dueSessions(season, saved.rounds, now);
if (!due.length) {
  console.log('No sessions waiting on a highlights video.');
  process.exit(0);
}

/** Every video (id + title) on a page of the F1 channel's search results. */
async function searchChannel(query) {
  const url = `https://www.youtube.com/@Formula1/search?query=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      'accept-language': 'en-US,en;q=0.9',
      // Skip the EU cookie-consent interstitial (declines everything non-essential).
      cookie: 'SOCS=CAI',
      'user-agent': 'Mozilla/5.0 (pit-box highlights checker)',
    },
  });
  if (!res.ok) throw new Error(`YouTube HTTP ${res.status}`);
  const html = await res.text();
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error('No search data in the YouTube page');
  const videos = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    const v = o.videoRenderer;
    if (v?.videoId) videos.push({ id: v.videoId, title: v.title?.runs?.map((r) => r.text).join('') ?? v.title?.simpleText ?? '' });
    for (const k in o) walk(o[k]);
  })(JSON.parse(m[1]));
  return videos;
}

let found = 0;
for (const { race, kind } of due) {
  const label = `R${race.round} ${race.name} ${kind === 'sprint' ? 'sprint' : 'race'}`;
  try {
    const videos = await searchChannel(`${kind === 'sprint' ? 'Sprint' : 'Race'} Highlights ${season.season} ${race.name}`);
    const hit = videos.find((v) => matchesHighlight(v.title, race, kind, season.season));
    if (!hit) { console.log(`${label}: not posted yet`); continue; }
    (saved.rounds[race.round] ??= {})[kind] = hit.id;
    found++;
    console.log(`${label}: found "${hit.title}" (${hit.id})`);
  } catch (err) {
    console.log(`${label}: check failed (${err.message})`);
  }
}

if (found) {
  // Keep rounds in order so diffs stay readable.
  saved.rounds = Object.fromEntries(Object.entries(saved.rounds).sort(([a], [b]) => a - b));
  await writeFile(file, `${JSON.stringify(saved, null, 2)}\n`);
  console.log(`Saved ${found} new video${found === 1 ? '' : 's'} to highlights.json.`);
}
