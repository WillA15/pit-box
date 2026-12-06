import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useNews, useSeason } from '../lib/useSeason.js';
import { useBookmarks } from '../lib/useBookmarks.js';
import { buildNewsFeed, filterNewsFeed, narrowNewsFeed } from '../lib/newsFeed.js';
import { driverList } from '../lib/driverStats.js';
import { TEAM_NEWS_NAMES, teamColor } from '../lib/teams.js';
import { updatedLabel, timeAgo as ago } from '../lib/format.js';
import { getNow } from '../lib/now.js';
import { Loading, LoadError } from '../components/Status.jsx';
import Segmented from '../components/Segmented.jsx';
import FollowPrompt from '../components/FollowPrompt.jsx';
import './News.css';

const PAGE = 20;

/** The first four tags, always including the driver the list is filtered by. */
const shownTags = (tags, driver) => {
  const picked = (t) => t.kind === 'drivers' && t.id === driver;
  return [...tags.filter(picked), ...tags.filter((t) => !picked(t))].slice(0, 4);
};

/** /news: every F1 story from the outlets, newest first, filterable by team or what you follow. */
export default function News() {
  const { data: season, error, loading } = useSeason();
  const news = useNews();
  return (
    <section className="page">
      <div className="page-head">
        <h1>News</h1>
        {news.generatedAt && (
          <p className="source-note" role="status">
            {news.liveLoading ? 'Checking for newer stories…' : <time dateTime={news.generatedAt}>{updatedLabel(news.generatedAt, getNow())}</time>}
          </p>
        )}
      </div>
      {loading && <Loading />}
      {error && <LoadError error={error} />}
      {season && <NewsBody season={season} news={news} />}
    </section>
  );
}

function NewsBody({ season, news }) {
  const [params, setParams] = useSearchParams();
  const bm = useBookmarks();
  const teams = season.constructorStandings.map((s) => s.constructorId);
  const grid = useMemo(() => driverList(season).current, [season]);
  // Team and driver can be picked together (stories about both); Following is its own view.
  const team = teams.includes(params.get('team')) ? params.get('team') : null;
  const driver = grid.some((d) => d.id === params.get('driver')) ? params.get('driver') : null;
  const show = team || driver ? 'pick' : params.get('show') === 'following' ? 'following' : 'all';
  const [limit, setLimit] = useState(PAGE);
  const now = getNow();

  const feed = useMemo(() => buildNewsFeed(news.items, season), [news.items, season]);
  const { drivers, teams: followedTeams } = bm;
  const stories = useMemo(
    () => (show === 'pick' ? narrowNewsFeed(feed, { team, driver }) : filterNewsFeed(feed, show, { drivers, teams: followedTeams })),
    [feed, show, team, driver, drivers, followedTeams],
  );
  const needFollows = show === 'following' && bm.count === 0;

  // Each change reads the address bar as it is now (the router's copy is from the last render), so a
  // team and a driver picked in quick succession both stick.
  const update = (change) => {
    setLimit(PAGE);
    const now = new URLSearchParams(window.location.search);
    setParams(Object.fromEntries(Object.entries(change(now)).filter(([, v]) => v)), { replace: true });
  };
  const chooseView = (value) => update(() => (value === 'following' ? { show: 'following' } : {}));
  const chooseTeam = (value) => update((prev) => ({ team: value, driver: prev.get('driver') }));
  const chooseDriver = (value) => update((prev) => ({ team: prev.get('team'), driver: value }));

  return (
    <>
      <p className="muted news__lede">
        The latest Formula 1 stories from Autosport, Motorsport.com, BBC Sport, RaceFans and The Race. When several
        outlets cover the same story, it's shown once.
      </p>
      <div className="toolbar news__toolbar">
        <Segmented
          label="Show stories"
          options={[{ value: 'all', label: 'All stories' }, { value: 'following', label: 'Following' }]}
          value={show === 'pick' ? null : show}
          onChange={chooseView}
        />
        <label className="news__team">
          <span>Team</span>
          <select value={team ?? ''} onChange={(e) => chooseTeam(e.target.value)}>
            <option value="">Any team</option>
            {teams.map((id) => <option key={id} value={id}>{TEAM_NEWS_NAMES[id] ?? season.constructors[id]?.name}</option>)}
          </select>
        </label>
        <label className="news__team">
          <span>Driver</span>
          <select value={driver ?? ''} onChange={(e) => chooseDriver(e.target.value)}>
            <option value="">Any driver</option>
            {teams.map((id) => {
              const line = grid.filter((d) => d.constructorId === id);
              return line.length > 0 && (
                <optgroup key={id} label={TEAM_NEWS_NAMES[id] ?? season.constructors[id]?.name}>
                  {line.map((d) => <option key={d.id} value={d.id}>{d.givenName} {d.familyName}</option>)}
                </optgroup>
              );
            })}
          </select>
        </label>
      </div>
      <FollowPrompt
        open={needFollows}
        onClose={() => chooseView('all')}
        text="Follow drivers and teams to see their stories here."
        dismissLabel="Show all stories"
      />

      {news.loading && <p className="muted">Loading news…</p>}
      {!news.loading && news.error && <LoadError onRetry={news.retry} />}
      {!news.loading && !news.error && stories.length === 0 && (
        <p className="panel muted">
          {needFollows
            ? <>You aren't following anyone yet. Tap ☆ next to a driver or team, or <Link to="/pit-wall">build your pit wall</Link>.</>
            : 'No recent stories match this filter.'}
        </p>
      )}

      <ol className="news-feed" aria-label="News stories">
        {stories.slice(0, limit).map((s, i) => (
          <motion.li
            key={s.lead.link}
            className="news-feed__item"
            style={{ '--team': s.tags[0] ? teamColor(s.tags[0].team) : 'var(--line)', '--lift': s.tags[0] ? teamColor(s.tags[0].team) : 'var(--accent)' }}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, PAGE) * 0.02 }}
            data-testid="news-story"
          >
            <p className="news-feed__meta">
              <b>{s.lead.source}</b> · <time dateTime={s.lead.date}>{ago(s.lead.date, now)}</time>
              {s.outlets > 1 && <span className="news-feed__count">{s.outlets} outlets</span>}
            </p>
            <h2 className="news-feed__title">
              <a href={s.lead.link} target="_blank" rel="noopener noreferrer">
                {s.lead.title}
                <span className="sr-only"> (opens {s.lead.source} in a new tab)</span>
              </a>
            </h2>
            {s.lead.summary && <p className="news-feed__summary">{s.lead.summary}</p>}
            {(s.tags.length > 0 || s.others.length > 0) && (
              <div className="news-feed__foot">
                {shownTags(s.tags, driver).map((t) => (
                  <Link key={`${t.kind}:${t.id}`} className="news-feed__tag" style={{ '--team': teamColor(t.team) }} to={t.kind === 'drivers' ? `/drivers/${t.id}` : `/constructors/${t.id}`}>
                    {t.label}
                  </Link>
                ))}
                {s.others.length > 0 && (
                  <span className="news-feed__also muted">
                    Also in{' '}
                    {s.others.map((o, j) => (
                      <span key={o.link}>
                        {j > 0 && ', '}
                        <a href={o.link} target="_blank" rel="noopener noreferrer">{o.source}<span className="sr-only"> (opens in a new tab)</span></a>
                      </span>
                    ))}
                  </span>
                )}
              </div>
            )}
          </motion.li>
        ))}
      </ol>
      {stories.length > limit && (
        <div className="news__more">
          <button type="button" className="btn btn--outline" onClick={() => setLimit((n) => n + PAGE)}>Show more stories</button>
        </div>
      )}
      <p className="source-note">
        Each headline opens the original article; all stories belong to their publishers.
        {news.source === 'snapshot' ? ' Showing saved stories (live feeds unavailable).' : ''}
      </p>
    </>
  );
}

