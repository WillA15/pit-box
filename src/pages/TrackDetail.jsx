import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { useSeason, useRace, useCircuits, useHighlights, useHighlightsLive } from '../lib/useSeason.js';
import { raceState, podium, nextSession } from '../lib/schedule.js';
import { flag } from '../lib/flags.js';
import { teamColor, teamShortName } from '../lib/teams.js';
import { plural } from '../lib/format.js';
import { getNow } from '../lib/now.js';
import { Loading, LoadError, SourceNote } from '../components/Status.jsx';
import TrackMap from '../components/TrackMap.jsx';
import Countdown from '../components/Countdown.jsx';
import { SessionList, timeZoneName } from '../components/NextUp.jsx';
import Tabs from '../components/Tabs.jsx';
import RaceTable from '../components/RaceTable.jsx';
import StartingGrid from '../components/StartingGrid.jsx';
import Icon from '../components/Icon.jsx';
import { highlightsUrl, mergeHighlights } from '../lib/highlights.js';
import './TrackDetail.css';

const fmtDate = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export default function TrackDetail() {
  const { round } = useParams();
  const { data: season, error, loading } = useSeason();
  const race = season?.races.find((r) => r.round === Number(round));

  if (loading) return <section className="page"><Loading /></section>;
  if (error) return <section className="page"><LoadError error={error} /></section>;
  if (!race) {
    return (
      <section className="page">
        <h1>Off track</h1>
        <p className="muted">There's no round {round} in 2026. <Link to="/tracks">See all tracks</Link>.</p>
      </section>
    );
  }
  return <TrackBody season={season} race={race} />;
}

function TrackBody({ season, race }) {
  const { data: circuits } = useCircuits();
  const { data: highlights } = useHighlights();
  const { data: newHighlights } = useHighlightsLive();
  const videos = mergeHighlights(season.season, highlights, newHighlights)[race.round];
  const circuit = circuits?.circuits[race.circuitId];
  const now = getNow();
  const state = raceState(race, now);
  const hasResults = race.status === 'completed' || race.sprintResults.length > 0;
  // Neighbouring races in calendar order, so a skipped round number never hides the buttons.
  const byRound = [...season.races].sort((a, b) => a.round - b.round);
  const at = byRound.findIndex((r) => r.round === race.round);
  const prev = byRound[at - 1];
  const next = byRound[at + 1];
  const winner = podium(race)[0];

  return (
    <section className="page track">
      <div className="track__topbar">
        <nav className="track__crumbs" aria-label="Breadcrumb">
          <Link to="/tracks">Tracks</Link>
          <span aria-hidden="true"> / </span>
          <span>Round {race.round}</span>
        </nav>
        {next && (
          <Link className="btn btn--outline btn--sm track__next" to={`/tracks/${next.round}`} title={`R${next.round} ${next.name}`}>
            Next Track
          </Link>
        )}
      </div>

      <header className="track__head">
        <div>
          <span className="tag">Round {race.round}</span>
          {race.sprint && <span className="tag tag--sprint">Sprint weekend</span>}
          <h1><span aria-hidden="true">{flag(race.country)} </span>{race.name}</h1>
          <p className="muted">{race.circuitName} · {race.locality}, {race.country} · {fmtDate.format(new Date(race.date ? `${race.date}T12:00:00Z` : race.start))}</p>
        </div>
        <div className="track__head-side">
          <div className="track__highlights">
            {race.sprint && (
              <HighlightsLink season={season.season} race={race} videoId={videos?.sprint} kind="sprint" label="Sprint highlights" ready={race.sprintResults.length > 0} />
            )}
            <HighlightsLink season={season.season} race={race} videoId={videos?.gp} kind="gp" label={race.sprint ? 'Grand Prix highlights' : 'Watch highlights'} ready={race.status === 'completed'} />
          </div>
          <SourceNote data={season} />
        </div>
      </header>

      <div className="track__top">
        <div className="panel track__map">
          <TrackMap
            outline={circuit?.outline}
            color={winner ? teamColor(winner.constructorId) : 'var(--accent)'}
            label={`${race.circuitName} map`}
            legend
          />
          {circuit?.outline && (
            <p className="muted track__map-note">
              Drawn from real car-position data ({circuit.outline.year} fastest race lap
              {circuit.outline.pitSource && circuit.outline.pitSource.year !== circuit.outline.year
                ? `; pit lane from the ${circuit.outline.pitSource.year} ${circuit.outline.pitSource.session.toLowerCase()}`
                : ''}
              ). The car laps at 4× real pace.
            </p>
          )}
        </div>
        <CircuitFacts circuit={circuit} race={race} />
      </div>

      {race.status !== 'completed' && <WeekendPanel race={race} state={state} now={now} />}

      {hasResults && <Results season={season} race={race} />}

      <nav className="track__pager" aria-label="Other rounds">
        {prev ? <Link className="btn btn--outline" to={`/tracks/${prev.round}`}>R{prev.round} {prev.name}</Link> : <span />}
        {next && <Link className="btn btn--outline" to={`/tracks/${next.round}`}>R{next.round} {next.name}</Link>}
      </nav>
    </section>
  );
}

function HighlightsLink({ season, race, videoId, kind, label, ready }) {
  if (!ready) {
    // Session hasn't been run yet: show the button greyed out until it has.
    return (
      <span className="btn btn--soon" aria-disabled="true">
        <Icon name="play" size={16} /> {label}
        <span className="btn__soon">Coming soon</span>
      </span>
    );
  }
  return (
    <a className="btn btn--primary" href={highlightsUrl(videoId, season, kind, race.name)} target="_blank" rel="noopener noreferrer">
      <Icon name="play" size={16} /> {label}
      <span className="sr-only"> on YouTube (opens in a new tab)</span>
    </a>
  );
}

function CircuitFacts({ circuit, race }) {
  // Completed: laps actually run. Upcoming: scheduled distance, taken from the last race here.
  const raceLaps = race.results[0]?.laps ?? circuit?.lastWinner?.laps;
  const facts = [
    ['Circuit length', circuit?.lengthKm ? `${circuit.lengthKm.toFixed(3)} km` : '–'],
    ['Corners', circuit?.corners ?? '–'],
    ['Race laps', raceLaps ?? '–'],
    ['Race distance', raceLaps && circuit?.lengthKm ? `${(raceLaps * circuit.lengthKm).toFixed(1)} km` : '–'],
    [
      'Lap record',
      circuit?.lapRecord ? circuit.lapRecord.time : '–',
      circuit?.lapRecord && `${circuit.lapRecord.driver}, ${circuit.lapRecord.season}`,
    ],
    [
      circuit?.lastWinner?.season === 2025 ? '2025 winner' : 'Previous winner',
      circuit?.lastWinner ? circuit.lastWinner.driver : 'New for 2026',
      circuit?.lastWinner && `${circuit.lastWinner.team}${circuit.lastWinner.season !== 2025 ? `, ${circuit.lastWinner.season}` : ''}`,
    ],
    ['First Grand Prix', circuit?.firstGrandPrix ?? '–'],
  ];
  return (
    <>
      <h2 className="sr-only">Circuit facts</h2>
      <dl className="stat-tiles track__facts">
        {facts.map(([label, value, sub]) => (
          <div className="stat-tile" key={label}>
            <dt className="stat-tile__label">{label}</dt>
            <dd className="stat-tile__value">
              {value}
              {sub && <span className="stat-tile__sub">{sub}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/**
 * A race weekend that isn't finished: every session in your time zone, a countdown to the next
 * one, and what to expect once the race is over.
 */
function WeekendPanel({ race, state, now }) {
  const upNext = nextSession(race, now);
  const raceOver = state === 'awaiting-results';
  const raceRunning = !raceOver && Date.parse(race.start) <= now.getTime();
  return (
    <div className="panel track__upcoming" data-testid="weekend-panel">
      <div className="track__weekend">
        <div>
          <h2 className="track__weekend-title">Weekend schedule</h2>
          <SessionList race={race} now={now} />
          <p className="muted track__tz">Times in your time zone ({timeZoneName}).</p>
        </div>
        <div className="track__weekend-side">
          {raceOver ? (
            <p role="status"><b>The race has finished.</b> Official results usually appear 1–3 hours after the chequered flag. This page checks for them every few minutes.</p>
          ) : raceRunning ? (
            <p role="status"><b>Race under way.</b> Results appear here after the chequered flag.</p>
          ) : (
            <Countdown to={upNext.start} label={upNext.name === 'Race' ? 'Race starts in' : `${upNext.name} in`} />
          )}
          <p className="muted">Results, tyre strategies and pit stops appear here after each session that scores points.</p>
        </div>
      </div>
    </div>
  );
}

function Results({ season, race }) {
  const [params, setParams] = useSearchParams();
  const { data: detail, loading, liveLoading, retry } = useRace(race.round);
  // Results can arrive (via the season's weekend polling) after this page first asked for the
  // tyre data; ask again once, so stints and pit stops show up too.
  const resultCount = race.results.length + race.sprintResults.length;
  const askedFor = useRef(resultCount);
  useEffect(() => {
    if (resultCount > askedFor.current && !liveLoading) {
      askedFor.current = resultCount;
      retry();
    }
  }, [resultCount, liveLoading, retry]);
  const tabs = [
    ...(race.results.length ? [{ value: 'gp', label: 'Grand Prix' }] : []),
    ...(race.sprint && race.sprintResults.length ? [{ value: 'sprint', label: 'Sprint' }] : []),
  ];
  const tab = tabs.some((t) => t.value === params.get('tab')) ? params.get('tab') : tabs[0]?.value;
  const setTab = (v) => setParams(v === tabs[0].value ? {} : { tab: v }, { replace: true });

  return (
    <div className="track__results">
      {tabs.length > 1 && <Tabs tabs={tabs} value={tab} onChange={setTab} label="Session" idPrefix="session" />}
      {loading && <p className="muted">Loading strategy data…</p>}
      {tab === 'gp' && (
        <motion.div key="gp" role={tabs.length > 1 ? 'tabpanel' : undefined} id="session-panel-gp" aria-labelledby={tabs.length > 1 ? 'session-tab-gp' : undefined} className="track__panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <QuickStats season={season} race={race} results={race.results} detail={detail?.grandPrix} kind="Grand Prix" />
          <div className="track__session">
            <div className="panel">
              <StartingGrid results={race.results} season={season} title="Starting grid" />
            </div>
            <div className="panel">
              <h2>Results &amp; pit strategy</h2>
              <RaceTable season={season} results={race.results} detail={detail?.grandPrix} variant="race" caption={`${race.name} results and tyre strategies`} />
            </div>
          </div>
        </motion.div>
      )}
      {tab === 'sprint' && (
        <motion.div key="sprint" role="tabpanel" id="session-panel-sprint" aria-labelledby="session-tab-sprint" className="track__panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <QuickStats season={season} race={race} results={race.sprintResults} detail={detail?.sprint} kind="Sprint" />
          <div className="track__session">
            <div className="panel">
              <StartingGrid results={race.sprintResults} season={season} title="Sprint grid" />
            </div>
            <div className="panel">
              <h2>Sprint results &amp; tyres</h2>
              <RaceTable season={season} results={race.sprintResults} detail={detail?.sprint} variant="sprint" caption={`${race.name} sprint results`} />
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function QuickStats({ season, race, results, detail, kind }) {
  const name = (id) => {
    const d = season.drivers[id];
    return d ? `${d.givenName} ${d.familyName}` : '–';
  };
  const winner = results.find((r) => r.pos === 1);
  // Pole: qualifying P1 for the Grand Prix; grid slot 1 for the sprint.
  const pole = kind === 'Sprint' ? results.find((r) => r.grid === 1) : race.qualifying.find((q) => q.pos === 1) ?? results.find((r) => r.grid === 1);
  const fastestJolpica = results.find((r) => r.fastestLap?.rank === 1);
  const fastest = detail?.fastest
    ? { who: name(detail.fastest.driverId), time: detail.fastest.time, lap: detail.fastest.lap }
    : fastestJolpica && { who: name(fastestJolpica.driverId), time: fastestJolpica.fastestLap.time, lap: fastestJolpica.fastestLap.lap };
  const rc = detail?.raceControl;
  const team = (id) => teamShortName(id, season.constructors[id]?.name);
  const tiles = [
    ['Winner', winner ? name(winner.driverId) : '–', winner && (winner.time ? `${team(winner.constructorId)} · ${winner.time}` : team(winner.constructorId)), winner && teamColor(winner.constructorId)],
    [kind === 'Sprint' ? 'Sprint pole' : 'Pole position', pole ? name(pole.driverId) : '–', pole && team(pole.constructorId), pole && teamColor(pole.constructorId)],
    ['Fastest lap', fastest ? fastest.time : '–', fastest && `${fastest.who}, lap ${fastest.lap}`],
    ['Pit stops', detail ? detail.totalStops : '–', detail && `${plural(detail.strategies.filter((s) => s.stopCount === 1).length, 'driver')} one-stopped`],
    ['Safety cars', rc ? rc.safetyCars : '–', rc && `${rc.virtualSafetyCars > 0 ? `${rc.virtualSafetyCars} VSC · ` : ''}${rc.redFlags} red flag${rc.redFlags === 1 ? '' : 's'}`],
  ];
  return (
    <dl className="stat-tiles quick-stats" aria-label={`${kind} quick stats`}>
      {tiles.map(([label, value, sub, color], i) => (
        <motion.div
          className="stat-tile"
          key={label}
          style={color ? { borderTop: `3px solid ${color}` } : undefined}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08 }}
        >
          <dt className="stat-tile__label">{label}</dt>
          <dd className="stat-tile__value">
            {value}
            {sub && <span className="stat-tile__sub">{sub}</span>}
          </dd>
        </motion.div>
      ))}
    </dl>
  );
}
