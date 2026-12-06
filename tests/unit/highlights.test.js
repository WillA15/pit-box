import { describe, it, expect } from 'vitest';
import { matchesHighlight, dueSessions, highlightsUrl, mergeHighlights } from '../../src/lib/highlights.js';
import { parseFeed } from '../../src/lib/f1/fetchHighlights.js';

const race = (o) => ({ round: 1, name: 'Australian Grand Prix', locality: 'Melbourne', sprint: false, start: '2026-03-08T04:00:00Z', sessions: [], ...o });

describe('matchesHighlight', () => {
  it('matches the race video and not other sessions or years', () => {
    const r = race();
    expect(matchesHighlight('Race Highlights | 2026 Australian Grand Prix', r, 'gp', 2026)).toBe(true);
    expect(matchesHighlight('Qualifying Highlights | 2026 Australian Grand Prix', r, 'gp', 2026)).toBe(false);
    expect(matchesHighlight('Race Highlights | 2025 Australian Grand Prix', r, 'gp', 2026)).toBe(false);
    expect(matchesHighlight('Sprint Highlights | 2026 Australian Grand Prix', r, 'gp', 2026)).toBe(false);
    expect(matchesHighlight('F2 Feature Race Highlights | 2026 Australian Grand Prix', r, 'gp', 2026)).toBe(false);
    expect(matchesHighlight('Race Highlights | 2026 Austrian Grand Prix', r, 'gp', 2026)).toBe(false);
  });

  it('tells sprint and race videos apart', () => {
    const r = race({ name: 'Chinese Grand Prix', locality: 'Shanghai', sprint: true });
    expect(matchesHighlight('Sprint Highlights | 2026 Chinese Grand Prix', r, 'sprint', 2026)).toBe(true);
    expect(matchesHighlight('Sprint Qualifying Highlights | 2026 Chinese Grand Prix', r, 'sprint', 2026)).toBe(false);
    expect(matchesHighlight('Race Highlights | 2026 Chinese Grand Prix', r, 'sprint', 2026)).toBe(false);
  });

  it("handles F1's own event names", () => {
    const brazil = race({ name: 'Brazilian Grand Prix', locality: 'São Paulo' });
    const barcelona = race({ name: 'Barcelona Grand Prix', locality: 'Barcelona' });
    const madrid = race({ name: 'Spanish Grand Prix', locality: 'Madrid' });
    const malaysia = race({ name: 'Bahrain Grand Prix in Malaysia', locality: 'Kuala Lumpur' });
    expect(matchesHighlight('Race Highlights | 2026 Sao Paulo Grand Prix', brazil, 'gp', 2026)).toBe(true);
    expect(matchesHighlight('Race Highlights | 2026 Barcelona-Catalunya Grand Prix', barcelona, 'gp', 2026)).toBe(true);
    expect(matchesHighlight('Race Highlights | 2026 Barcelona-Catalunya Grand Prix', madrid, 'gp', 2026)).toBe(false);
    expect(matchesHighlight('Race Highlights | 2026 Spanish Grand Prix', barcelona, 'gp', 2026)).toBe(false);
    expect(matchesHighlight('Race Highlights | 2026 Bahrain Grand Prix in Malaysia', malaysia, 'gp', 2026)).toBe(true);
  });
});

describe('dueSessions', () => {
  const season = {
    races: [
      race({ round: 1, start: '2026-12-06T13:00:00Z' }),
      race({ round: 2, sprint: true, start: '2026-12-06T13:00:00Z', sessions: [{ name: 'Sprint', start: '2026-12-05T14:00:00Z' }] }),
    ],
  };
  const due = (now, saved = {}) => dueSessions(season, saved, new Date(now)).map((d) => `${d.race.round}${d.kind}`);

  it('waits 2 hours after the scheduled start', () => {
    expect(due('2026-12-06T14:59:00Z')).toEqual(['2sprint']);
    expect(due('2026-12-06T15:00:00Z')).toEqual(['1gp', '2sprint', '2gp']);
  });
  it('skips sessions that already have a video, and gives up after a week', () => {
    expect(due('2026-12-06T19:00:00Z', { 1: { gp: 'x' }, 2: { sprint: 'y' } })).toEqual(['2gp']);
    expect(due('2026-12-14T00:00:00Z')).toEqual([]);
  });
});

describe('mergeHighlights', () => {
  it('adds new videos to the saved ones and ignores other seasons', () => {
    const saved = { season: 2026, rounds: { 1: { sprint: 'a' }, 2: { gp: 'b' } } };
    const live = { season: 2026, rounds: { 1: { gp: 'c' } } };
    expect(mergeHighlights(2026, saved, live)).toEqual({ 1: { sprint: 'a', gp: 'c' }, 2: { gp: 'b' } });
    expect(mergeHighlights(2026, saved, null)).toEqual(saved.rounds);
    expect(mergeHighlights(2026, { season: 2025, rounds: { 1: { gp: 'x' } } })).toEqual({});
  });
});

describe('parseFeed', () => {
  it('reads each video, not the channel title', () => {
    const xml = '<feed><title>FORMULA 1</title><entry><yt:videoId>a-_1</yt:videoId><title>Race Highlights | 2026 Abu Dhabi Grand Prix</title></entry></feed>';
    expect(parseFeed(xml)).toEqual([{ id: 'a-_1', title: 'Race Highlights | 2026 Abu Dhabi Grand Prix' }]);
  });
});

describe('highlightsUrl', () => {
  it('links to the video, or searches the channel without one', () => {
    expect(highlightsUrl('abc', 2026, 'gp', 'Abu Dhabi Grand Prix')).toBe('https://www.youtube.com/watch?v=abc');
    expect(highlightsUrl(undefined, 2026, 'sprint', 'Abu Dhabi Grand Prix')).toContain('@Formula1/search?query=Sprint%20Highlights%202026%20Abu%20Dhabi');
  });
});
