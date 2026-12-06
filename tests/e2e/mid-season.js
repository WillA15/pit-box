// Some tests need a race still to come (countdowns, the upcoming list). Once every race has been
// run, they use the season as it was before the last one: call serveMidSeason(page) before opening
// a page. While the snapshot still has a race to come, they use it as it is.
import { season as real } from './season-data.js';

const done = (r) => r.status === 'completed';
const finished = real.races.every(done);
export const season = !finished ? real : {
  ...real,
  races: real.races.map((r, i, all) => (i < all.length - 1 ? r : { ...r, status: 'upcoming', results: [], sprintResults: [], qualifying: [] })),
};

const completed = season.races.filter(done);
const upcoming = season.races.filter((r) => !done(r));
export const latest = completed.at(-1);
export const next = upcoming[0];
export const completedCount = completed.length;
export const upcomingCount = upcoming.length;
export const completedSprints = completed.filter((r) => r.sprint);
export const upcomingSprints = upcoming.filter((r) => r.sprint);
// A moment after the latest race and before the next weekend starts: the next race has a countdown.
export const NOW = new Date(Date.parse(latest.start) + 3 * 24 * 3600 * 1000).toISOString().replace('.000', '');

export async function serveMidSeason(page) {
  if (finished) await page.route('**/data/season.json', (route) => route.fulfill({ json: season }));
}
