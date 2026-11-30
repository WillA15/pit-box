import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { constructorList, constructorStats, teamDrivers, teamHeadToHeads } from '../lib/constructorStats.js';
import { nationalityFlag } from '../lib/driverStats.js';
import { computeStandingsHistory, championClinch } from '../lib/standingsHistory.js';
import { rankNewsForTeam } from '../lib/news.js';
import { teamColor, teamShortName, TEAM_NEWS_NAMES } from '../lib/teams.js';
import { plural, pts } from '../lib/format.js';
import { useNews } from '../lib/useSeason.js';
import { getNow } from '../lib/now.js';
import { SourceNote } from '../components/Status.jsx';
import FollowChip from '../components/FollowChip.jsx';
import Trophy from '../components/Trophy.jsx';
import TeamLogo from '../components/TeamLogo.jsx';
import DriverLink from '../components/DriverLink.jsx';
import NewsList from '../components/NewsList.jsx';
import './Drivers.css';
import './Constructors.css';

const ordinal = (n) => (n == null ? '–' : `P${n}`);
const CLASSIFIED = /^\d+$/;

export default function ConstructorProfile({ season, teamId }) {
  const navigate = useNavigate();
  const team = season.constructors[teamId];
  const champion = useMemo(() => championClinch(computeStandingsHistory(season.races), season.races, 'constructors'), [season]);
  const stats = useMemo(() => (team ? constructorStats(season, teamId) : null), [season, teamId, team]);
  const drivers = useMemo(() => (team ? teamDrivers(season, teamId) : []), [season, teamId, team]);
  const h2h = useMemo(() => (team ? teamHeadToHeads(season, teamId) : []), [season, teamId, team]);
  if (!team) {
    return (
      <section className="page">
        <h1>Team not found</h1>
        <p className="muted">No 2026 team matches “{teamId}”. <Link to="/constructors">See all constructors</Link>.</p>
      </section>
    );
  }
  const short = teamShortName(teamId, team.name);
  const color = teamColor(teamId);
  const lineup = drivers.filter((d) => d.current);

  return (
    <section className="page driver team" style={{ '--team': color }}>
      <nav className="driver__nav" aria-label="Constructors">
        <Link className="btn btn--outline btn--sm" to="/constructors">All constructors</Link>
        <label>
          <span className="sr-only">Switch team</span>
          <select value={teamId} onChange={(e) => navigate(`/constructors/${e.target.value}`)} aria-label="Switch team">
            {constructorList(season).map((c) => <option key={c.id} value={c.id}>{teamShortName(c.id, c.name)}</option>)}
          </select>
        </label>
      </nav>

      <motion.header className="driver__hero team__hero" key={teamId} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
        <span className="driver__number" aria-hidden="true">{stats.position ?? ''}</span>
        <div className="driver__id team__id">
          <TeamLogo id={teamId} name={team.name} size={88} />
          <div>
            <span className="tag">{stats.position ? `P${stats.position} in the championship` : 'Constructor'}</span>
            <h1>
              {short}
              {champion?.id === teamId && <Trophy title={`2026 Constructors' Champion, clinched at round ${champion.round}`} size={30} />}
            </h1>
            <p className="muted">
              <span aria-hidden="true">{nationalityFlag(team.nationality)}</span> {team.nationality}
            </p>
            {lineup.length > 0 && (
              <p className="team__lineup">
                Drivers:{' '}
                {lineup.map((d, i) => (
                  <span key={d.id}>{i ? ' & ' : ''}<DriverLink season={season} id={d.id} /></span>
                ))}
              </p>
            )}
          </div>
        </div>
        <div className="driver__follow">
          <FollowChip kind="teams" id={teamId} name={short} color={color} />
          <SourceNote data={season} />
        </div>
      </motion.header>

      <section aria-labelledby="season-h">
        <h2 id="season-h">2026 season</h2>
        <dl className="stat-tiles driver__stats">
          {[
            ['Championship', ordinal(stats.position), plural(stats.points, 'point')],
            ['Wins', stats.wins, stats.sprintWins ? `+ ${plural(stats.sprintWins, 'sprint win')}` : null],
            ['Podiums', stats.podiums],
            ['1-2 finishes', stats.oneTwos],
            ['Poles', stats.poles],
            ['Fastest laps', stats.fastestLaps],
            ['Both in points', stats.doublePoints, `of ${plural(stats.rounds.filter((r) => r.results.length).length, 'race')}`],
            ['DNFs', stats.dnfs],
            ['Best finish', ordinal(stats.bestFinish)],
            ['Sprint points', stats.sprintPoints],
          ].map(([label, value, sub], i) => (
            <motion.div className="stat-tile" key={label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <dt className="stat-tile__label">{label}</dt>
              <dd className="stat-tile__value">
                {value}
                {sub && <span className="stat-tile__sub">{sub}</span>}
              </dd>
            </motion.div>
          ))}
        </dl>
      </section>

      <div className="driver__split">
        <section className="panel" aria-labelledby="drivers-h">
          <h2 id="drivers-h">Drivers</h2>
          <Lineup season={season} drivers={drivers} total={stats.points} color={color} />
        </section>
        <section className="panel" aria-labelledby="h2h-h">
          <h2 id="h2h-h">Teammate head-to-head</h2>
          {h2h.length === 0 && <p className="muted">No teammate data yet.</p>}
          {h2h.map((h) => <HeadToHead key={`${h.driverId}-${h.teammateId}`} h={h} season={season} color={color} />)}
        </section>
      </div>

      <Results season={season} rounds={stats.rounds} />
      <TeamNews teamName={TEAM_NEWS_NAMES[teamId] ?? short} />
    </section>
  );
}

/** Each driver's share of the team's points, with links to their profiles. */
function Lineup({ season, drivers, total, color }) {
  if (!drivers.length) return <p className="muted">No races yet.</p>;
  return (
    <ul className="lineup">
      {drivers.map((d, i) => {
        const driver = season.drivers[d.id];
        const share = total ? (d.points / total) * 100 : 0;
        return (
          <li key={d.id} className="lineup__row">
            <div className="lineup__name">
              <span className="lineup__num" aria-hidden="true">{driver?.number ?? ''}</span>
              <DriverLink season={season} id={d.id} />
              {!d.current && <span className="tag">Earlier in 2026</span>}
              <b className="lineup__pts">{pts(d.points)}</b>
            </div>
            <div className="lineup__bar" aria-hidden="true">
              <motion.span style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${share}%` }} transition={{ duration: 0.9, delay: i * 0.1, ease: 'easeOut' }} />
            </div>
            <p className="lineup__meta muted">
              {Math.round(share)}% of team points · {plural(d.starts, 'start')} · {plural(d.wins, 'win')} · {plural(d.podiums, 'podium')}
              {d.bestFinish ? ` · best P${d.bestFinish}` : ''}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function HeadToHead({ h, season, color }) {
  const a = season.drivers[h.driverId];
  const b = season.drivers[h.teammateId];
  const rows = [
    ['Qualifying', h.quali],
    ['Race', h.race],
    ['Points', h.points],
  ];
  return (
    <div className="h2h" data-testid="h2h">
      <div className="h2h__names">
        <DriverLink season={season} id={h.driverId} variant="last" />
        <span className="muted">{h.rounds} round{h.rounds === 1 ? '' : 's'} together</span>
        <DriverLink season={season} id={h.teammateId} variant="last" />
      </div>
      {rows.map(([label, [x, y]]) => {
        const total = x + y || 1;
        return (
          <div className="h2h__row" key={label} aria-label={`${label}: ${a?.familyName} ${x}, ${b?.familyName} ${y}`}>
            <span className={`h2h__val${x > y ? ' is-ahead' : ''}`}>{x}</span>
            <div className="h2h__bar" aria-hidden="true">
              <motion.span className="h2h__a" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${(x / total) * 100}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
              <motion.span className="h2h__b" initial={{ width: 0 }} animate={{ width: `${(y / total) * 100}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
              <span className="h2h__label">{label}</span>
            </div>
            <span className={`h2h__val${y > x ? ' is-ahead' : ''}`}>{y}</span>
          </div>
        );
      })}
    </div>
  );
}

const finish = (r) => (CLASSIFIED.test(r.positionText ?? '') ? `P${r.pos}` : r.positionText === 'R' ? 'DNF' : r.positionText);

/** Round by round: both cars' finishes (driver names link to their profiles) and the team's points. */
function Results({ season, rounds }) {
  const navigate = useNavigate();
  if (!rounds.length) return null;
  const best = Math.max(...rounds.map((r) => r.points), 1);
  return (
    <section className="team-results-wrap" aria-labelledby="results-h">
      <h2 id="results-h">Results by round</h2>
      <div className="team-results__scroll">
        <table className="team-results">
          <thead>
            <tr>
              <th scope="col">Rd</th>
              <th scope="col">Grand Prix</th>
              <th scope="col">Finishes</th>
              <th scope="col">Points</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((r) => (
              <tr key={r.round} className="team-results__row" onClick={() => navigate(`/tracks/${r.round}`)}>
                <td className="team-results__rd">{r.round}</td>
                <td className="team-results__gp"><Link to={`/tracks/${r.round}`}>{r.name.replace(/ Grand Prix$/, '')}</Link></td>
                <td>
                  <span className="team-results__cars">
                    {r.results.map((x) => ({ ...x, code: season.drivers[x.driverId]?.code ?? x.driverId })).map((x) => (
                      <span key={x.driverId} className={`team-results__car${x.pos <= 3 && CLASSIFIED.test(x.positionText) ? ' is-podium' : ''}${CLASSIFIED.test(x.positionText) ? '' : ' is-out'}`}>
                        {x.code} {finish(x)}
                      </span>
                    ))}
                    {!r.results.length && <span className="muted">Sprint only</span>}
                  </span>
                </td>
                <td>
                  <span className="team-results__pts">
                    <span className="team-results__bar" aria-hidden="true" style={{ width: `${(r.points / best) * 100}%` }} />
                    <span>{r.points}</span>
                  </span>
                </td>
                <td className="team-results__total">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="source-note">Points include sprints. Gold = podium. Tap a round for that race.</p>
    </section>
  );
}

function TeamNews({ teamName }) {
  const news = useNews();
  const now = getNow();
  // Re-rank every ten minutes, not on every render.
  const tick = Math.floor(now.getTime() / 600000);
  const stories = useMemo(() => rankNewsForTeam(news.items, teamName, { now: new Date(tick * 600000) }), [news.items, teamName, tick]);
  return <NewsList news={news} stories={stories} now={now} empty={`No recent stories mention ${teamName}. Check back after the next session.`} />;
}
