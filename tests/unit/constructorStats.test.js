import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { constructorList, constructorStats, teamDrivers, teamHeadToHeads, searchConstructors } from '../../src/lib/constructorStats.js';
import { pageTitle } from '../../src/lib/pageTitle.js';
import { labelForPath } from '../../src/lib/backStack.js';

const season = JSON.parse(readFileSync(new URL('../../public/data/season.json', import.meta.url)));
const done = season.races.filter((r) => r.results.length).length;

describe('constructorStats (real 2026 snapshot)', () => {
  it('points and wins agree with the official constructor standings', () => {
    for (const s of season.constructorStandings) {
      const st = constructorStats(season, s.constructorId);
      expect(st.points, s.constructorId).toBe(s.points);
      expect(st.wins, s.constructorId).toBe(s.wins);
      expect(st.rounds.at(-1).total, s.constructorId).toBe(s.points);
    }
  });
  it('wins and podiums across all teams add up per completed race', () => {
    const all = season.constructorStandings.map((s) => constructorStats(season, s.constructorId));
    expect(all.reduce((n, s) => n + s.wins, 0)).toBe(done);
    expect(all.reduce((n, s) => n + s.podiums, 0)).toBe(done * 3);
    expect(all.reduce((n, s) => n + s.oneTwos, 0)).toBeLessThanOrEqual(done);
  });
  it("a team's drivers' points add up to the team total", () => {
    for (const s of season.constructorStandings) {
      const sum = teamDrivers(season, s.constructorId).reduce((n, d) => n + d.points, 0);
      expect(sum, s.constructorId).toBe(s.points);
    }
  });
});

describe('constructorList', () => {
  it('lists every team in championship order with its current pair of drivers', () => {
    const list = constructorList(season);
    expect(list.map((c) => c.id)).toEqual(season.constructorStandings.map((s) => s.constructorId));
    for (const c of list) expect(c.drivers.filter((d) => d.current).length, c.id).toBe(2);
  });
});

describe('teamHeadToHeads', () => {
  it('pairs Antonelli and Russell once at Mercedes', () => {
    const h = teamHeadToHeads(season, 'mercedes');
    expect(h).toHaveLength(1);
    expect([h[0].driverId, h[0].teammateId].sort()).toEqual(['antonelli', 'russell']);
  });
});

describe('searchConstructors', () => {
  const list = constructorList(season);
  it('finds teams by name, alias or driver', () => {
    expect(searchConstructors(list, season, 'ferr')[0].id).toBe('ferrari');
    expect(searchConstructors(list, season, 'sauber')[0].id).toBe('audi');
    expect(searchConstructors(list, season, 'verstappen')[0].id).toBe('red_bull');
    expect(searchConstructors(list, season, '')).toHaveLength(list.length);
  });
});

describe('titles and back labels', () => {
  it('name the Constructors pages', () => {
    expect(pageTitle('/constructors', null)).toBe('Constructors · Pit Box');
    expect(pageTitle('/constructors/haas', season)).toBe('Haas · Pit Box');
    expect(labelForPath('/constructors', season)).toBe('Constructors');
    expect(labelForPath('/constructors/red_bull', season)).toBe('Red Bull');
  });
});
