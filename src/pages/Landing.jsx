import { useMemo } from 'react';
import { useSeason } from '../lib/useSeason.js';
import { computeStandingsHistory, titleFight } from '../lib/standingsHistory.js';
import { nextRace } from '../lib/schedule.js';
import { teamColor, teamShortName } from '../lib/teams.js';
import { getNow } from '../lib/now.js';
import { Loading, LoadError, SourceNote } from '../components/Status.jsx';
import Hero from '../components/Hero.jsx';
import GapMeter, { driverName, driverColor } from '../components/GapMeter.jsx';
import Podium from '../components/Podium.jsx';
import PitWallPreview from '../components/PitWallPreview.jsx';
import LatestHeadlines from '../components/LatestHeadlines.jsx';
import './Landing.css';


export default function Landing() {
  const { data: season, error, loading } = useSeason();
  return (
    <section className="page landing">
      {loading && <Loading />}
      {error && <LoadError error={error} />}
      {season && <LandingBody season={season} />}
    </section>
  );
}

function LandingBody({ season }) {
  const history = useMemo(() => computeStandingsHistory(season.races), [season]);
  const drivers = useMemo(() => titleFight(history, season.races, 'drivers'), [history, season]);
  const teams = useMemo(() => titleFight(history, season.races, 'constructors'), [history, season]);
  const next = nextRace(season.races, getNow());
  const latest = [...season.races].reverse().find((r) => r.results.length);
  const raceName = (round) => season.races.find((r) => r.round === round)?.name ?? `round ${round}`;
  const champions = { drivers: drivers?.championId ?? null, constructors: teams?.championId ?? null };
  const done = season.races.filter((r) => r.results.length).length;

  return (
    <>
      <Hero season={season} race={next} />

      <div className="landing__fights">
        <GapMeter fight={drivers} title="Drivers' title" link={{ to: '/standings', label: 'Full Standings' }} nameOf={driverName(season)} colorOf={driverColor(season)} raceName={raceName} />
        <GapMeter fight={teams} title="Constructors' title" link={{ to: '/standings?view=constructors', label: 'Full Standings' }} nameOf={(id) => teamShortName(id, season.constructors[id]?.name)} colorOf={teamColor} raceName={raceName} />
        {latest && <Podium season={season} race={latest} championId={champions.drivers} />}
      </div>

      <PitWallPreview season={season} champions={champions} />

      <LatestHeadlines season={season} />

      <div className="landing__foot">
        <p className="source-note">{done} of {season.races.length} rounds complete.</p>
        <SourceNote data={season} />
      </div>
    </>
  );
}
