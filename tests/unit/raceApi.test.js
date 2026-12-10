import { describe, it, expect, vi, afterEach } from 'vitest';

// The calendar has rounds 1 and 2; buildRace succeeds unless a test says the upstream is down.
let upstreamDown = false;
const built = [];
vi.mock('../../src/lib/f1/seasonCache.js', () => ({
  getSeasonCached: async () => ({ season: 2026, races: [{ round: 1 }, { round: 2 }] }),
  cacheSecondsFor: () => 3600,
}));
vi.mock('../../src/lib/f1/buildRace.js', () => ({
  buildRace: async (season, round) => {
    built.push(round);
    if (upstreamDown) throw new Error('OpenF1 down');
    return { round, strategies: [] };
  },
}));

const { default: race } = await import('../../api/race.js');

const call = async (query) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } };
  await race({ url: `/api/race?${query}` }, res);
  return res;
};

afterEach(() => { upstreamDown = false; built.length = 0; vi.restoreAllMocks(); });

describe('/api/race', () => {
  it('rejects a round that is not a number in range', async () => {
    expect((await call('round=abc')).statusCode).toBe(400);
    expect((await call('round=0')).statusCode).toBe(400);
  });

  it('answers 404 straight away for a round the calendar does not have', async () => {
    const res = await call('round=3');
    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({ error: 'no_such_round' });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(built).toEqual([]);
  });

  it('serves a round on the calendar', async () => {
    const res = await call('round=2');
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ round: 2, source: 'live' });
  });

  it('still reports an upstream failure as 502', async () => {
    upstreamDown = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await call('round=2')).statusCode).toBe(502);
  });
});
