import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { constructorList, searchConstructors } from '../lib/constructorStats.js';
import { nationalityFlag } from '../lib/driverStats.js';
import { teamColor, teamShortName } from '../lib/teams.js';
import { pts, plural } from '../lib/format.js';
import { useBookmarks } from '../lib/useBookmarks.js';
import { SourceNote } from '../components/Status.jsx';
import FollowStar from '../components/FollowStar.jsx';
import TeamLogo from '../components/TeamLogo.jsx';
import DriverLink from '../components/DriverLink.jsx';
import SearchBar, { useSearchQuery } from '../components/SearchBar.jsx';
import './Drivers.css';
import './Constructors.css';

export default function ConstructorPicker({ season }) {
  const all = useMemo(() => constructorList(season), [season]);
  const [query, setQuery] = useSearchQuery();
  const teams = useMemo(() => searchConstructors(all, season, query), [all, season, query]);
  const searching = query.trim() !== '';

  return (
    <section className="page">
      <div className="page-head">
        <h1>Constructors</h1>
        <SourceNote data={season} />
      </div>
      <p className="muted">Pick a team for its 2026 season, how its drivers stack up, every result and the stories everyone's writing about it.</p>
      <SearchBar
        id="team-search"
        label="Search teams"
        placeholder="Team, driver or nationality"
        query={query}
        onChange={setQuery}
        found={teams.length}
        noun="team"
      />
      {searching && !teams.length && <p className="panel muted">No teams match “{query.trim()}”.</p>}
      {teams.length > 0 && (
        <ol className="team-grid" aria-label="2026 constructors">
          {teams.map((c, i) => <TeamCard key={c.id} c={c} season={season} i={i} />)}
        </ol>
      )}
    </section>
  );
}

function TeamCard({ c, season, i }) {
  const { has } = useBookmarks();
  const short = teamShortName(c.id, c.name);
  const lineup = c.drivers.filter((d) => d.current);
  const shown = lineup.length ? lineup : c.drivers.slice(0, 2);
  const past = c.drivers.filter((d) => !shown.includes(d));
  return (
    <motion.li initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.6) }}>
      <article
        className={`team-card${has('teams', c.id) ? ' is-followed' : ''}`}
        style={{ '--team': teamColor(c.id) }}
        data-testid="team-card"
      >
        <div className="team-card__head">
          <TeamLogo id={c.id} name={c.name} size={52} />
          <div className="team-card__name">
            <span className="driver-card__pos">{c.standing ? `P${c.standing.pos}` : '–'}</span>
            {/* The team name link covers the whole card; driver links sit above it. */}
            <h2><Link className="team-card__link" to={`/constructors/${c.id}`}>{short}</Link></h2>
            <small className="muted"><span aria-hidden="true">{nationalityFlag(c.nationality)}</span> {c.nationality}</small>
          </div>
          <span className="team-card__star"><FollowStar kind="teams" id={c.id} label={short} /></span>
        </div>
        <p className="team-card__pts">
          <b>{pts(c.standing?.points ?? 0)}</b>
          <span className="muted">{plural(c.standing?.wins ?? 0, 'win')}</span>
        </p>
        <ul className="team-card__drivers" aria-label={`${short} drivers`}>
          {shown.map((d) => (
            <li key={d.id}>
              <DriverLink season={season} id={d.id} />
              <span className="muted">{pts(d.points)}</span>
            </li>
          ))}
        </ul>
        {past.length > 0 && (
          <p className="team-card__past muted">
            Also drove: {past.map((d, k) => (
              <span key={d.id}>{k ? ', ' : ''}<DriverLink season={season} id={d.id} variant="last" /></span>
            ))}
          </p>
        )}
      </article>
    </motion.li>
  );
}
