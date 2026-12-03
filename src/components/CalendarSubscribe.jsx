import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';

const FEED_PATH = '/api/calendar';

/**
 * Subscribe to the season calendar (every session). Unlike a downloaded file, a subscription is
 * re-checked by the calendar app, so moved sessions update by themselves. Apple Calendar and
 * Outlook open the webcal:// link; Google Calendar needs the https link pasted into "From URL".
 * `onDownload` adds a one-time calendar-file download of the remaining races as a secondary button.
 */
export default function CalendarSubscribe({ onDownload }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(t);
  }, [copied]);
  const https = `${window.location.origin}${FEED_PATH}`;
  const webcal = https.replace(/^https?:/, 'webcal:');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(https);
      setCopied(true);
    } catch {
      window.prompt('Copy this calendar link:', https);
    }
  };
  return (
    <div className="calendar-subscribe">
      <a className="btn btn--primary" href={webcal}>
        <Icon name="calendar" size={16} /> Subscribe to calendar
      </a>
      <button type="button" className="btn btn--outline" onClick={copy}>
        {copied ? 'Link copied' : 'Copy link for Google Calendar'}
      </button>
      {onDownload && (
        <button type="button" className="btn btn--outline" onClick={onDownload}>
          Download remaining races
        </button>
      )}
      <span className="sr-only" role="status">{copied ? 'Calendar link copied' : ''}</span>
    </div>
  );
}
