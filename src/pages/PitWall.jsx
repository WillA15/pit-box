import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
import { PreviewNote } from '../components/AuthForm.jsx';
import { ordinal } from '../lib/format.js';
import '../components/LoginPrompt.css';
import './PitWall.css';

// The chart library is big, so it loads only when this page needs it.
const PointsChart = lazy(() => import('../components/PointsChart.jsx'));

// "3h ago", "yesterday", "4 days ago" (same wording as the driver page news).
const ago = (iso, now) => {
  const h = Math.round((now - Date.parse(iso)) / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
};

export default function PitWall() {
  const { data: season, error, loading } = useSeason();
  const { user } = useAuth();
  return (
    <section className="page">
      <div className="page-head">
        <h1>My Pit Wall</h1>
        <SourceNote data={season} />
      </div>
      {!user ? <LoginGate /> : (
        <>
          {loading && <Loading />}
          {error && <LoadError error={error} />}
          {season && <PitWallBody season={season} user={user} />}
        </>
      )}
    </section>
  );
}

/**
 * Logged out: a pop-up over a faded outline of the page, explaining the pit wall, with
 * Log in and Sign up. The top bar stays usable, so it isn't a trap.
 */
function LoginGate() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const next = encodeURIComponent(pathname);
  // "Not now" (or Escape) goes back to the page they came from, or home if they landed here directly.
  const leave = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/', { replace: true });
  };
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') leave(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  return (
    <>
      <div className="pw-ghost" aria-hidden="true">
        <div className="pw-ghost__bar" />
        <div className="pw-ghost__grid"><div /><div /><div /></div>
        <div className="pw-ghost__panel" />
      </div>
      {createPortal(
        <div className="pw-gate">
          <motion.div
            className="pw-gate__box"
            role="dialog"
            aria-labelledby="pw-gate-title"
            aria-describedby="pw-gate-text"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            <span className="tag">My Pit Wall</span>
            <h2 id="pw-gate-title">Your race weekend, your way</h2>
            <div id="pw-gate-text" className="pw-gate__text">
              <p>
                My Pit Wall is your own dashboard. Follow the drivers and teams you care about and see their
                standings, recent results, points race and news together, with a countdown to the next race.
              </p>
              <p className="muted">Log in with your Google account to see your saved drivers and teams, or to start your own.</p>
            </div>
            <div className="pw-gate__actions">
              <Link className="btn btn--primary" to={`/login?next=${next}`}>Log in with Google</Link>
            </div>
            <PreviewNote />
            <button type="button" className="pw-gate__later" onClick={leave}>Not now</button>
          </motion.div>
        </div>,
        document.body,
      )}
    </>
  );
}

function PitWallBody({ season, user }) {
  const bm = useBookmarks();
  const history = useMemo(() => computeStandingsHistory(season.races), [season]);
  const now = getNow();
  const next = nextRace(season.races, now);

  if (bm.count === 0) return <EmptyState season={season} />;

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
      <SyncNote user={user} />
    </>
  );
}

const SYNC_TEXT = {
  syncing: 'Saving to your account…',
  synced: 'Your follows are saved to your account, so they show up wherever you sign in.',
  local: 'Your follows are saved in this browser.',
  signed_out: 'Your sign-in on this device ended, so follows are only saved here for now. Log out and back in to sync them again.',
  error: "Couldn't reach Pit Box to save your follows to your account. They're kept here and will sync when you're back online.",
};

function SyncNote({ user }) {
  const { status, retry } = useFollowSync();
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
        Follow drivers and teams to get their results, points trend and news in one place. Tap ☆ anywhere on the site, or pick some here.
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
  const now = getNow();
  const stories = useMemo(() => pitWallNews(news.items, season, follows, { now }), [news.items, season, follows.drivers.join(), follows.teams.join(), now.getTime() / 600000 | 0]);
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
