// Season statistics for Constructors, computed from the season document (pure, testable).
import { teamShortName, TEAM_NEWS_NAMES } from './teams.js';
import { teammateHeadToHead } from './driverStats.js';
import { normalize, words, scoreQuery, rankBy } from './search.js';

const CLASSIFIED = /^\d+$/;
const isClassified = (r) => CLASSIFIED.test(r?.positionText ?? '');
const didNotStart = (r) => r.positionText === 'W' || r.positionText === 'F' || /did not start|withdrew/i.test(r.status ?? '');

/** Every result row (Grand Prix and sprint) a team scored in a race. */
const teamRows = (race, id) => ({
  gp: race.results.filter((x) => x.constructorId === id),
  sprint: race.sprintResults.filter((x) => x.constructorId === id),
});

/**
 * Drivers who raced for a team in 2026, most points for the team first.
 * `current` marks the drivers in the team's car at the latest race.
 */
export function teamDrivers(season, id) {
  const byDriver = new Map();
  const latest = [...season.races].reverse().find((r) => r.results.length);
  const onGrid = new Set(latest?.results.filter((x) => x.constructorId === id).map((x) => x.driverId) ?? []);
  for (const race of season.races) {
    const { gp, sprint } = teamRows(race, id);
    for (const r of [...gp, ...sprint]) {
      if (!byDriver.has(r.driverId)) byDriver.set(r.driverId, { id: r.driverId, points: 0, starts: 0, wins: 0, podiums: 0, bestFinish: null, current: onGrid.has(r.driverId) });
      byDriver.get(r.driverId).points += r.points ?? 0;
    }
    for (const r of gp) {
      const d = byDriver.get(r.driverId);
      if (!didNotStart(r)) d.starts++;
      if (isClassified(r)) {
        if (r.pos === 1) d.wins++;
        if (r.pos <= 3) d.podiums++;
        d.bestFinish = d.bestFinish == null ? r.pos : Math.min(d.bestFinish, r.pos);
      }
    }
  }
  return [...byDriver.values()].sort((a, b) => Number(b.current) - Number(a.current) || b.points - a.points);
}

/** Teams in championship order, each with its current drivers. */
export function constructorList(season) {
  const standing = new Map(season.constructorStandings.map((s) => [s.constructorId, s]));
  return Object.values(season.constructors)
    .map((c) => ({ ...c, standing: standing.get(c.id) ?? null, drivers: teamDrivers(season, c.id) }))
    .filter((c) => c.standing || c.drivers.length)
    .sort((a, b) => (a.standing?.pos ?? 99) - (b.standing?.pos ?? 99) || a.name.localeCompare(b.name));
}

export function constructorStats(season, id) {
  const standing = season.constructorStandings.find((s) => s.constructorId === id) ?? null;
  const rounds = [];
  for (const race of season.races) {
    const { gp, sprint } = teamRows(race, id);
    if (!gp.length && !sprint.length) continue;
    const quali = race.qualifying.filter((x) => x.constructorId === id || gp.some((r) => r.driverId === x.driverId));
    const points = [...gp, ...sprint].reduce((n, r) => n + (r.points ?? 0), 0);
    rounds.push({ round: race.round, name: race.name, country: race.country, results: [...gp].sort((a, b) => a.pos - b.pos), sprint, quali, points });
  }
  const gp = rounds.flatMap((r) => r.results);
  const classified = gp.filter(isClassified);
  let running = 0;
  return {
    position: standing?.pos ?? null,
    points: standing?.points ?? rounds.reduce((n, r) => n + r.points, 0),
    wins: classified.filter((r) => r.pos === 1).length,
    podiums: classified.filter((r) => r.pos <= 3).length,
    oneTwos: rounds.filter((r) => r.results.filter(isClassified).map((x) => x.pos).sort((a, b) => a - b).join() === '1,2').length,
    poles: rounds.filter((r) => r.quali.some((q) => q.pos === 1)).length,
    fastestLaps: gp.filter((r) => r.fastestLap?.rank === 1).length,
    dnfs: gp.filter((r) => !isClassified(r) && !didNotStart(r)).length,
    doublePoints: rounds.filter((r) => r.results.length > 1 && r.results.every((x) => (x.points ?? 0) > 0)).length,
    bestFinish: classified.length ? Math.min(...classified.map((r) => r.pos)) : null,
    sprintPoints: rounds.reduce((n, r) => n + r.sprint.reduce((m, x) => m + (x.points ?? 0), 0), 0),
    sprintWins: rounds.filter((r) => r.sprint.some((x) => isClassified(x) && x.pos === 1)).length,
    rounds: rounds.map((r) => ({ ...r, total: (running += r.points) })),
  };
}

/** Head-to-heads between drivers who shared this team's garage (one entry per pair). */
export function teamHeadToHeads(season, id) {
  const drivers = teamDrivers(season, id);
  const ids = new Set(drivers.map((d) => d.id));
  const seen = new Set();
  const out = [];
  for (const d of drivers) {
    for (const h of teammateHeadToHead(season, d.id)) {
      if (!ids.has(h.teammateId)) continue;
      const key = [d.id, h.teammateId].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ driverId: d.id, ...h });
    }
  }
  return out.sort((a, b) => b.rounds - a.rounds);
}

// Extra names people type for a team, beyond its short and official names.
const TEAM_ALIASES = {
  rb: ['Racing Bulls', 'VCARB', 'Visa Cash App'],
  red_bull: ['Red Bull Racing', 'RBR'],
  aston_martin: ['Aston', 'AMR'],
  mercedes: ['Merc', 'AMG'],
  audi: ['Sauber', 'Kick Sauber'],
};

/** Search the team list by team name, nationality or any of its drivers. */
export function searchConstructors(list, season, query) {
  return rankBy(list, query, (c) => {
    const names = [teamShortName(c.id, c.name), c.name, TEAM_NEWS_NAMES[c.id], ...(TEAM_ALIASES[c.id] ?? [])].filter(Boolean).map(normalize);
    const drivers = c.drivers.map((d) => season.drivers[d.id]).filter(Boolean)
      .flatMap((d) => [normalize(d.familyName), normalize(`${d.givenName} ${d.familyName}`), normalize(d.code)]);
    const nat = normalize(c.nationality);
    return scoreQuery(query, (q) => {
      if (names.some((n) => n === q)) return 100;
      if (names.some((n) => n.startsWith(q))) return 90;
      if (names.some((n) => words(n).some((w) => w.startsWith(q)))) return 80;
      if (drivers.some((n) => n === q || n.startsWith(q) || words(n).some((w) => w.startsWith(q)))) return 70;
      if (nat.startsWith(q)) return 50;
      return 0;
    });
  });
}
