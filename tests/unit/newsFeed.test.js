import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildNewsFeed, filterNewsFeed } from '../../src/lib/newsFeed.js';

const season = JSON.parse(readFileSync(new URL('../../public/data/season.json', import.meta.url)));

const item = (title, source, hoursAgo, summary = '') => ({
  title,
  source,
  summary,
  link: `https://example.com/${encodeURIComponent(title)}/${source}`,
  date: new Date(Date.UTC(2026, 10, 30, 12) - hoursAgo * 3600000).toISOString(),
});

const items = [
  item('Verstappen wins thrilling Qatar Grand Prix', 'Autosport', 1),
  item('Verstappen wins Qatar Grand Prix thriller', 'BBC Sport', 3),
  item('Verstappen wins Qatar Grand Prix in thriller', 'BBC Sport', 4),
  item('Ferrari confirms new technical director', 'The Race', 2),
  item('Haas finalises 2027 line-up', 'RaceFans', 30, 'Bearman stays at the team.'),
];

describe('buildNewsFeed', () => {
  const feed = buildNewsFeed(items, season);

  it('groups the same story from several outlets and lists newest stories first', () => {
    expect(feed.map((s) => s.lead.title)).toEqual([
      'Verstappen wins thrilling Qatar Grand Prix',
      'Ferrari confirms new technical director',
      'Haas finalises 2027 line-up',
    ]);
    expect(feed[0].outlets).toBe(2);
    expect(feed[0].others.map((x) => x.source)).toEqual(['BBC Sport']); // one link per outlet
  });

  it('tags drivers and teams named in the title or summary', () => {
    expect(feed[0].tags.map((t) => t.id)).toEqual(['max_verstappen']);
    expect(feed[1].tags.map((t) => t.id)).toEqual(['ferrari']);
    expect(feed[2].tags.map((t) => t.id).sort()).toEqual(['bearman', 'haas']);
  });

  it('filters by team (its drivers count too) and by what you follow', () => {
    expect(filterNewsFeed(feed, 'all')).toHaveLength(3);
    expect(filterNewsFeed(feed, 'red_bull').map((s) => s.lead.source)).toEqual(['Autosport']);
    expect(filterNewsFeed(feed, 'haas')).toHaveLength(1);
    expect(filterNewsFeed(feed, 'following', { drivers: ['bearman'], teams: ['ferrari'] }).map((s) => s.lead.title)).toEqual([
      'Ferrari confirms new technical director',
      'Haas finalises 2027 line-up',
    ]);
    expect(filterNewsFeed(feed, 'following')).toEqual([]);
  });
});

describe('narrowNewsFeed', async () => {
  const { narrowNewsFeed } = await import('../../src/lib/newsFeed.js');
  const feed = buildNewsFeed([
    ...items,
    item('Hamilton and Verstappen clash at Ferrari test', 'Autosport', 5),
  ], season);

  it('filters by driver, by team, or by both at once', () => {
    expect(narrowNewsFeed(feed, {})).toHaveLength(feed.length);
    expect(narrowNewsFeed(feed, { driver: 'max_verstappen' }).map((s) => s.lead.source)).toEqual(['Autosport', 'Autosport']);
    expect(narrowNewsFeed(feed, { team: 'ferrari' }).map((s) => s.lead.title)).toEqual([
      'Ferrari confirms new technical director',
      'Hamilton and Verstappen clash at Ferrari test',
    ]);
    expect(narrowNewsFeed(feed, { team: 'ferrari', driver: 'max_verstappen' }).map((s) => s.lead.title)).toEqual([
      'Hamilton and Verstappen clash at Ferrari test',
    ]);
    expect(narrowNewsFeed(feed, { team: 'haas', driver: 'max_verstappen' })).toEqual([]);
  });
});
