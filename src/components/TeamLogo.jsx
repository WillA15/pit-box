import { useState } from 'react';
import { teamColor, teamShortName } from '../lib/teams.js';
import './TeamLogo.css';

// Official 2026 team logos from Formula 1's image CDN, keyed by Jolpica constructorId -> CDN team slug.
const CDN_SLUG = {
  mercedes: 'mercedes',
  ferrari: 'ferrari',
  red_bull: 'redbullracing',
  mclaren: 'mclaren',
  rb: 'racingbulls',
  alpine: 'alpine',
  haas: 'haasf1team',
  audi: 'audi',
  williams: 'williams',
  aston_martin: 'astonmartin',
  cadillac: 'cadillac',
};
export const teamLogoUrl = (id) =>
  CDN_SLUG[id] ? `https://media.formula1.com/image/upload/c_fit,h_160/q_auto/v1740000000/common/f1/2026/${CDN_SLUG[id]}/2026${CDN_SLUG[id]}logo.webp` : null;

/**
 * A team's logo on a light badge. If there is no logo file (or it fails to load),
 * it shows the team's initials in its colour instead.
 */
export default function TeamLogo({ id, name, size = 48 }) {
  const [failed, setFailed] = useState(false);
  const src = teamLogoUrl(id);
  const short = teamShortName(id, name);
  const initials = short.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <span className="team-logo" style={{ '--team': teamColor(id), '--size': `${size}px` }}>
      {src && !failed ? (
        <img src={src} alt={`${short} logo`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <span className="team-logo__mono" role="img" aria-label={`${short} logo`}>{initials}</span>
      )}
    </span>
  );
}
