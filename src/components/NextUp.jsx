import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { nextSession } from '../lib/schedule.js';
import { buildICS, downloadICS } from '../lib/ics.js';
import { flag } from '../lib/flags.js';
import Countdown from './Countdown.jsx';
import Icon from './Icon.jsx';
import './NextUp.css';

// "Fri, Dec 4, 4:30 AM" in the viewer's own time zone.
const fmtSession = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const tzName = new Intl.DateTimeFormat(undefined, { timeZoneName: 'long' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value
  ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

export const sessionTime = (iso) => fmtSession.format(new Date(iso));
export const timeZoneName = tzName;

/** Every session of a race weekend with its start time; past ones fade, the next one is marked. */
export function SessionList({ race, now, label }) {
  const upNext = nextSession(race, now);
  return (
    <ul className="sessions" aria-label={label ?? `${race.name} sessions`}>
      {race.sessions.map((s) => {
        const past = Date.parse(s.start) < now.getTime();
        const isNext = !past && s.name === upNext.name;
        return (
          <li
            key={s.name}
            className={`sessions__row${s.name === 'Race' ? ' is-race' : ''}${s.name.startsWith('Sprint') ? ' is-sprint' : ''}${past ? ' is-past' : ''}${isNext ? ' is-next' : ''}`}
            aria-current={isNext ? 'true' : undefined}
          >
            <span>{s.name}</span>
            <time dateTime={s.start}>{sessionTime(s.start)}</time>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The next race weekend: name, venue, every session in your time zone, a countdown to the next
 * session (not just the race), and buttons to add the weekend to a calendar or open the track.
 */
export default function NextUp({ race, now, tag = `Next race · Round ${race.round}`, trackLink = true }) {
  const upNext = nextSession(race, now);
  return (
    <motion.div className="panel next-up" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} data-testid="next-up">
      <div className="next-up__info">
        <span className="tag">{tag}</span>
        {race.sprint && <span className="tag tag--sprint">Sprint weekend</span>}
        <h2>
          <span aria-hidden="true">{flag(race.country)} </span>
          {race.name}
        </h2>
        <p className="muted">{race.circuitName} · {race.locality}, {race.country}</p>
        <SessionList race={race} now={now} />
        <p className="muted next-up__tz">Times in your time zone ({tzName}).</p>
      </div>
      <div className="next-up__side">
        <Countdown to={upNext.start} label={`${upNext.name} in`} />
        <div className="next-up__actions">
          <button type="button" className="btn btn--primary" onClick={() => downloadICS(`f1-2026-round-${race.round}.ics`, buildICS([race], { sessions: 'all' }))}>
            <Icon name="calendar" size={16} /> Add weekend
          </button>
          {trackLink && <Link className="btn btn--outline" to={`/tracks/${race.round}`}>Track Guide</Link>}
        </div>
      </div>
    </motion.div>
  );
}
