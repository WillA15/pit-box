import { Link } from 'react-router-dom';

/** A driver's name that opens their profile. `variant`: "full" (Lando Norris), "last" (Norris) or "code" (NOR). */
export default function DriverLink({ season, id, variant = 'full', className, children }) {
  const d = season.drivers[id];
  const text = !d ? id : variant === 'last' ? d.familyName : variant === 'code' ? d.code ?? d.familyName : `${d.givenName} ${d.familyName}`;
  return (
    <Link className={`driver-link${className ? ` ${className}` : ''}`} to={`/drivers/${id}`} title={d ? `${d.givenName} ${d.familyName}: driver profile` : undefined}>
      {children ?? text}
    </Link>
  );
}
