import { teamShortName } from './teams.js';

// Browser tab title for each route, e.g. "Standings · Pit Box".
const SITE = 'Pit Box';
const STATIC = {
  '/standings': 'Standings',
  '/schedule': 'Schedule',
  '/tracks': 'Tracks',
  '/drivers': 'Drivers',
  '/constructors': 'Constructors',
  '/news': 'News',
  '/pit-wall': 'My Pit Wall',
  '/login': 'Log in',
  '/privacy': 'Privacy',
};

export function pageTitle(pathname, season) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/') return SITE;
  if (STATIC[path]) return `${STATIC[path]} · ${SITE}`;

  const track = path.match(/^\/tracks\/(\d+)$/);
  if (track) {
    const round = Number(track[1]);
    const race = season?.races?.find((r) => r.round === round);
    return `${race?.name ?? `Round ${round}`} · ${SITE}`;
  }

  const driver = path.match(/^\/drivers\/([^/]+)$/);
  if (driver) {
    const d = season?.drivers?.[driver[1]];
    return d ? `${d.givenName} ${d.familyName} · ${SITE}` : `Drivers · ${SITE}`;
  }

  const team = path.match(/^\/constructors\/([^/]+)$/);
  if (team) {
    const c = season?.constructors?.[team[1]];
    return c ? `${teamShortName(c.id, c.name)} · ${SITE}` : `Constructors · ${SITE}`;
  }

  return `Page not found · ${SITE}`;
}
