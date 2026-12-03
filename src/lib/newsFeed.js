// The site-wide news feed (pure, testable): every story from the outlets, newest first, with the
// same story from several outlets grouped together and tagged with the drivers and teams it's about.
import { clusterStories, relevance } from './news.js';
import { TEAM_NEWS_NAMES } from './teams.js';
import { driverList } from './driverStats.js';

/** Tags for one article: current-grid drivers and teams it names (title or summary). */
function tagsFor(item, drivers, teams) {
  const tags = [];
  for (const d of drivers) if (relevance(item, d) > 0) tags.push({ kind: 'drivers', id: d.id, label: d.familyName, team: d.constructorId });
  for (const t of teams) if (relevance(item, { familyName: t.name, givenName: '' }) > 0) tags.push({ kind: 'teams', id: t.id, label: t.name, team: t.id });
  return tags;
}

/**
 * Group the items into stories, newest first. Each story: { lead, others, outlets, date, tags }.
 * `lead` is the newest article; `others` are the other outlets' versions of the same story.
 */
export function buildNewsFeed(items, season) {
  const { current } = driverList(season);
  const teams = season.constructorStandings.map((s) => ({ id: s.constructorId, name: TEAM_NEWS_NAMES[s.constructorId] ?? season.constructors[s.constructorId]?.name })).filter((t) => t.name);
  return clusterStories(items).map((c) => {
    const [lead, ...rest] = c.items; // clusterStories keeps each story's items newest first
    const tags = new Map();
    for (const it of c.items) for (const t of tagsFor(it, current, teams)) tags.set(`${t.kind}:${t.id}`, t);
    const seen = new Set([lead.source]);
    const others = rest.filter((x) => !seen.has(x.source) && seen.add(x.source));
    return { lead, others, outlets: seen.size, date: lead.date, tags: [...tags.values()] };
  }).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

/**
 * Narrow the feed. filter: 'all' | 'following' | a team id. For a team, stories about the team or
 * any of its drivers count; for 'following', stories about anyone followed or their teams' names.
 */
export function filterNewsFeed(feed, filter, follows = { drivers: [], teams: [] }) {
  if (filter === 'all') return feed;
  if (filter === 'following') {
    const d = new Set(follows.drivers);
    const t = new Set(follows.teams);
    return feed.filter((s) => s.tags.some((x) => (x.kind === 'drivers' ? d.has(x.id) : t.has(x.id))));
  }
  return feed.filter((s) => s.tags.some((x) => x.team === filter));
}

/**
 * Narrow the feed by a team and/or a driver. Both set: only stories that match both (a story about
 * the driver that also concerns the team or one of its drivers). Neither set: the whole feed.
 */
export function narrowNewsFeed(feed, { team = null, driver = null } = {}) {
  let out = feed;
  if (team) out = filterNewsFeed(out, team);
  if (driver) out = out.filter((s) => s.tags.some((x) => x.kind === 'drivers' && x.id === driver));
  return out;
}
