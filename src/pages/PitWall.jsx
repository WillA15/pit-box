import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSeason, useNews } from '../lib/useSeason.js';
import { useBookmarks } from '../lib/useBookmarks.js';
import { useAuth, useFollowSync } from '../lib/useAuth.js';
import { bookmarks } from '../lib/bookmarkStore.js';
import { computeStandingsHistory } from '../lib/standingsHistory.js';
import { driverSummary, teamSummary, pitWallNews } from '../lib/pitWall.js';
import { driverList } from '../lib/driverStats.js';
import { nextRace } from '../lib/schedule.js';
import { teamColor, teamShortName } from '../lib/teams.js';
import { flag } from '../lib/flags.js';
import { getNow } from '../lib/now.js';
import { Loading, LoadError, SourceNote } from '../components/Status.jsx';
import Countdown from '../components/Countdown.jsx';
import FollowChip from '../components/FollowChip.jsx';
import FollowStar from '../components/FollowStar.jsx';
import AuthForm from '../components/AuthForm.jsx';
import { ordinal, timeAgo as ago } from '../lib/format.js';
import './PitWall.css';

// The chart library is big, so it loads only when this page needs it.
const PointsChart = lazy(() => import('../components/PointsChart.jsx'));

export default function PitWall() {
  const { data: season, error, loading } = useSeason();
  return (
    <section className="page">
      <div className="page-head">
        <h1>My Pit Wall</h1>
        <SourceNote data={season} />
      </div>
      {loading && <Loading />}
      {error && <LoadError error={error} />}
      {season && <PitWallBody season={season} />}
    </section>
  );
}

function PitWallBody({ season }) {
  const bm = useBookmarks();
  const history = useMemo(() => computeStandingsHistory(season.races), [season]);
  const now = getNow();
  const next = nextRace(season.races, now);

  if (bm.count === 0) return <><EmptyState season={season} /><SyncNote /></>;

  const drivers = bm.drivers.filter((id) => season.drivers[id]).map((id) => driverSummary(season, history, id));
  const teams = bm.teams.filter((id) => season.constructors[id]).map((id) => teamSummary(season, history, id));
  const lastIdx = history.rounds.length - 1;
  const raceName = (r) => season.races.find((x) => x.round === r)?.name;

  return (
    <>
      <Following season={season} />

      {next && (
        <motion.div className="panel pw-next" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div>
            <span className="tag">Next up · Round {next.round}</span>
            <h2><span aria-hidden="true">{flag(next.country)} </span>{next.name}</h2>
            <p className="muted">{next.circuitName}</p>
            <Link className="btn btn--primary" to={`/tracks/${next.round}`}>Track guide</Link>
          </div>
          <Countdown to={next.start} label="Lights out in" />
        </motion.div>
      )}

      {drivers.length > 0 && (
        <section aria-labelledby="pw-drivers">
          <h2 id="pw-drivers">Your drivers</h2>
          <ol className="pw-grid">
            <AnimatePresence>
              {drivers.map((s, i) => <DriverCard key={s.id} s={s} season={season} i={i} />)}
            </AnimatePresence>
          </ol>
        </section>
      )}

      {teams.length > 0 && (
        <section aria-labelledby="pw-teams">
          <h2 id="pw-teams">Your teams</h2>
          <ol className="pw-grid">
            <AnimatePresence>
              {teams.map((s, i) => <TeamCard key={s.id} s={s} season={season} i={i} />)}
            </AnimatePresence>
          </ol>
        </section>
      )}

      {drivers.length > 0 && (
        <div className="panel">
          <h2>Points race</h2>
          <Suspense fallback={null}>
          <PointsChart
            history={history}
            kind="drivers"
            t={lastIdx}
            animate
            raceName={raceName}
            series={drivers.map((d, i) => ({
              id: d.id,
              label: season.drivers[d.id].code,
              color: teamColor(season.drivers[d.id].constructorId),
              dashed: drivers.slice(0, i).some((o) => season.drivers[o.id].constructorId === season.drivers[d.id].constructorId),
            }))}
          />
          </Suspense>
        </div>
      )}

      <YourNews season={season} follows={{ drivers: bm.drivers, teams: bm.teams }} />
      <SyncNote />
    </>
  );
}

const SYNC_TEXT = {
  syncing: 'Saving to your account…',
  synced: 'Your follows are saved to your account, so they show up wherever you sign in.',
  local: 'Your follows are saved in this browser.',
  error: "Couldn't reach Pit Box to save your follows to your account. They're kept here and will sync when you're back online.",
};

/**
 * Where your follows are kept. Guests get an optional log-in for syncing across devices; a
 * signed-in device without a sync session gets a Google button right here to turn sync on.
 */
function SyncNote() {
  const { user } = useAuth();
  const { status, retry } = useFollowSync();
  if (!user) {
    return (
      <div className="panel pw-sync" data-testid="pw-sync">
        <p>
          <b>Saved in this browser.</b>{' '}
          <span className="muted">Log in with Google to keep your pit wall on every device. It's optional.</span>
        </p>
        <Link className="btn btn--outline btn--sm" to="/login?next=%2Fpit-wall">Log in with Google</Link>
      </div>
    );
  }
  if (status === 'needs_signin' || status === 'signed_out') {
    return (
      <div className="panel pw-sync" data-testid="pw-sync" role="status">
        <p>
          <b>Sync is off on this device.</b>{' '}
          <span className="muted">
            Your follows are saved in this browser. Sign in again to keep them the same on every device.
          </span>
        </p>
        <AuthForm compact next="/pit-wall" />
      </div>
    );
  }
  return (
    <p className="source-note" role={status === 'error' ? 'alert' : undefined}>
      Logged in with Google as {user}. {SYNC_TEXT[status] ?? SYNC_TEXT.local}
      {status === 'error' && <> <button type="button" className="link-button" onClick={retry}>Try again</button></>}
    </p>
  );
}

function EmptyState({ season }) {
  return (
    <div className="panel pw-empty">
      <h2>Build your pit wall</h2>
      <p className="muted">
        Follow drivers and teams to get their results, points trend and news in one place. Tap ☆ anywhere on the site, or pick some here. No account needed.
      </p>
      <QuickPick season={season} />
    </div>
  );
}

function QuickPick({ season }) {
  const { current } = driverList(season);
  const teams = season.constructorStandings.map((s) => s.constructorId);
  return (
    <div className="pw-pick">
      <h3>Drivers</h3>
      <div className="chip-row">
        {current.map((d) => (
          <FollowChip key={d.id} kind="drivers" id={d.id} label={d.familyName} color={teamColor(d.constructorId)} />
        ))}
      </div>
      <h3>Teams</h3>
      <div className="chip-row">
        {teams.map((id) => (
          <FollowChip key={id} kind="teams" id={id} label={teamShortName(id, season.constructors[id]?.name)} color={teamColor(id)} />
        ))}
      </div>
    </div>
  );
}

function Following({ season }) {
  const bm = useBookmarks();
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);
  return (
    <>
    <div className="pw-following">
      <span className="muted">Following</span>
      <div className="chip-row">
        {bm.drivers.map((id) => season.drivers[id] && (
          <FollowChip key={id} kind="drivers" id={id} label={season.drivers[id].familyName} color={teamColor(season.drivers[id].constructorId)} />
        ))}
        {bm.teams.map((id) => season.constructors[id] && (
          <FollowChip key={id} kind="teams" id={id} label={teamShortName(id, season.constructors[id].name)} color={teamColor(id)} />
        ))}
      </div>
      <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding((a) => !a)}>
        {adding ? 'Done' : '+ Add more'}
      </button>
      <button
        type="button"
        className="btn pw-clear"
        onClick={() => { if (confirm) { bookmarks.clear(); setConfirm(false); } else { setConfirm(true); setTimeout(() => setConfirm(false), 4000); } }}
      >
        {confirm ? 'Tap again to clear all' : 'Clear all'}
      </button>
    </div>
    <AnimatePresence>
      {adding && (
        <motion.div className="panel" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
          <QuickPick season={season} />
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}

function DriverCard({ s, season, i }) {
  const d = season.drivers[s.id];
  const color = teamColor(d.constructorId);
  const name = `${d.givenName} ${d.familyName}`;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: i * 0.06 }}
      className="pw-card pw-card--roomy pw-card--link"
      style={{ '--team': color }}
      data-testid="pw-driver"
    >
      <header className="pw-card__head">
        <div>
          {/* Stretched to cover the whole card (see .pw-card__name--card), so a click anywhere opens the profile. */}
          <Link to={`/drivers/${s.id}`} className="pw-card__name pw-card__name--card">{name}</Link>
          <small className="muted">{teamShortName(d.constructorId, season.constructors[d.constructorId]?.name)}</small>
        </div>
        <FollowStar kind="drivers" id={s.id} label={name} />
      </header>
      <div className="pw-card__nums">
        <div><b>{s.standing ? `P${s.standing.pos}` : '–'}</b><small>Championship</small></div>
        <div><b>{s.standing?.points ?? 0}</b><small>Points</small></div>
        <div>
          <b>{!s.latest ? '–' : s.latest.label === 'DNF' ? 'DNF' : ordinal(s.latest.pos)}</b>
          <small>Latest Placement</small>
        </div>
      </div>
      {s.recent.length > 0 && (
        <div className="pw-recent">
          <h3 className="pw-recent__title">Recent Placements</h3>
          <ol className="pw-form" aria-label="Last five results">
            {s.recent.map((r) => (
              <li key={r.round} className={r.label === 'DNF' ? 'is-dnf' : r.pos <= 3 ? 'is-podium' : ''} title={`R${r.round} ${r.name}`}>{r.label}</li>
            ))}
          </ol>
        </div>
      )}
    </motion.li>
  );
}

function TeamCard({ s, season, i }) {
  const color = teamColor(s.id);
  const name = teamShortName(s.id, season.constructors[s.id]?.name ?? s.id);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: i * 0.06 }}
      className="pw-card pw-card--roomy"
      style={{ '--team': color }}
      data-testid="pw-team"
    >
      <header className="pw-card__head">
        <div>
          <span className="pw-card__name">{name}</span>
          <small className="muted">Constructors' championship</small>
        </div>
        <FollowStar kind="teams" id={s.id} label={name} />
      </header>
      <div className="pw-card__nums">
        <div><b>{s.standing ? `P${s.standing.pos}` : '–'}</b><small>Championship</small></div>
        <div><b>{s.standing?.points ?? 0}</b><small>Points</small></div>
        <div><b>{s.standing?.wins ?? 0}</b><small>Wins</small></div>
      </div>
      {s.latest && (
        <div className="pw-recent">
          <h3 className="pw-recent__title">Latest Placements</h3>
          <ul className="pw-cars">
            {s.latest.cars.map((c) => (
              <li key={c.driverId} className={c.label === 'DNF' ? 'is-dnf' : c.pos <= 3 ? 'is-podium' : ''}>
                <span className="pw-cars__text">
                  <b>{c.label === 'DNF' ? 'DNF' : ordinal(c.pos)}</b>
                  <small>{season.drivers[c.driverId]?.familyName ?? c.driverId}</small>
                </span>
                <Link
                  className="btn btn--outline btn--sm pw-cars__link"
                  to={`/drivers/${c.driverId}`}
                  aria-label={`Profile: ${season.drivers[c.driverId]?.givenName ?? ''} ${season.drivers[c.driverId]?.familyName ?? c.driverId}`.trim()}
                >
                  Profile
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </motion.li>
  );
}

function YourNews({ season, follows }) {
  const news = useNews();
  // "Now" in 10-minute steps, so the ranking isn't redone on every render.
  const tick = Math.floor(getNow().getTime() / 600000);
  const now = useMemo(() => new Date(tick * 600000), [tick]);
  const { drivers, teams } = follows;
  const stories = useMemo(() => pitWallNews(news.items, season, { drivers, teams }, { now }), [news.items, season, drivers, teams, now]);
  return (
    <section aria-labelledby="pw-news">
      <h2 id="pw-news">Your news</h2>
      {news.loading && <p className="muted">Loading news…</p>}
      {!news.loading && !stories.length && <p className="panel muted">No recent stories about the drivers and teams you follow.</p>}
      <ol className="pw-news">
        {stories.map((s, i) => (
          <motion.li key={s.lead.link} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} data-testid="pw-news">
            <span className="pw-news__about">{s.about.join(' · ')}</span>
            <a href={s.lead.link} target="_blank" rel="noopener noreferrer">
              {s.lead.title}
              <span className="sr-only"> (opens {s.lead.source} in a new tab)</span>
            </a>
            <small className="muted">
              <time dateTime={s.lead.date}>{ago(s.lead.date, now)}</time> · {s.lead.source}{s.outlets > 1 ? ` + ${s.outlets - 1} more` : ''}</small>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
