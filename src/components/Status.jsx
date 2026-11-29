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

// "Updated 5:13 PM": the same wording on every page, whichever source (live feed or saved snapshot) the data came from.
export function SourceNote({ data }) {
  if (!data) return null;
  return (
    <p className="source-note">
      {data.generatedAt ? <time dateTime={data.generatedAt}>{updatedLabel(data.generatedAt, getNow())}</time> : 'Updated recently'}
    </p>
  );
}
