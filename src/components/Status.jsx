/** Shared loading / error / last-updated indicators. */
import { useSeason } from '../lib/useSeason.js';
import { updatedLabel } from '../lib/format.js';
import { getNow } from '../lib/now.js';
export function Loading({ label = 'Loading data' }) {
  return <p className="muted" role="status">{label}…</p>;
}

// onRetry is optional; without it the button re-requests the season data.
export function LoadError({ onRetry }) {
  const { retry } = useSeason();
  return (
    <div className="panel" role="alert">
      <h3>Couldn't load race data</h3>
      <p className="muted">Check your connection and try again.</p>
      <button type="button" className="btn" onClick={() => (onRetry ? onRetry() : retry ? retry() : window.location.reload())}>
        Try again
      </button>
    </div>
  );
}

// "Results through Qatar GP (R22) · Checked 5:13 PM": which race the standings include, and when the
// site last checked for newer results (not when results last changed). Other data: "Updated 5:13 PM".
export function SourceNote({ data }) {
  if (!data) return null;
  const now = getNow();
  const race = typeof data.standingsRound === 'number' ? data.races?.find((r) => r.round === data.standingsRound) : null;
  if (!race) {
    return (
      <p className="source-note">
        {data.generatedAt ? <time dateTime={data.generatedAt}>{updatedLabel(data.generatedAt, now)}</time> : 'Updated recently'}
      </p>
    );
  }
  return (
    <p className="source-note">
      Results through {race.name.replace(/ Grand Prix$/, ' GP')} (R{race.round})
      {data.generatedAt && <> · <time dateTime={data.generatedAt}>{updatedLabel(data.generatedAt, now, undefined, 'Checked')}</time></>}
    </p>
  );
}
