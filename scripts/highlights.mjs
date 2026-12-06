// Finds official FORMULA 1 highlight videos on YouTube and saves their IDs to
// public/data/highlights.json. Only looks for sessions that started 2+ hours ago (and less than
// a week ago) and don't have a video yet, so most runs finish instantly without any requests.
//   node scripts/highlights.mjs            -> check due sessions
//   node scripts/highlights.mjs --now=2026-12-06T19:00:00Z   -> pretend it's that time (testing)
// Uses only Node built-ins so the hourly GitHub Action can skip `npm ci`.
import { readFile, writeFile } from 'node:fs/promises';
import { dueSessions } from '../src/lib/highlights.js';
import { findHighlights } from '../src/lib/f1/fetchHighlights.js';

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

let found = 0;
for (const { race, kind, video, error } of await findHighlights(due, season.season)) {
  const label = `R${race.round} ${race.name} ${kind === 'sprint' ? 'sprint' : 'race'}`;
  if (video) {
    (saved.rounds[race.round] ??= {})[kind] = video.id;
    found++;
    console.log(`${label}: found "${video.title}" (${video.id})`);
  } else {
    console.log(error ? `${label}: check failed (${error.message})` : `${label}: not posted yet`);
  }
}

if (found) {
  // One round per line, in order, so diffs stay readable.
  const lines = Object.entries(saved.rounds).sort(([x], [y]) => x - y)
    .map(([round, v]) => `    "${round}": { ${Object.entries(v).map(([k, id]) => `"${k}": "${id}"`).join(', ')} }`);
  await writeFile(file, `{\n  "season": ${saved.season},\n  "rounds": {\n${lines.join(',\n')}\n  }\n}\n`);
  console.log(`Saved ${found} new video${found === 1 ? '' : 's'} to highlights.json.`);
}
