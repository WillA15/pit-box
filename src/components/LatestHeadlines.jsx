import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useNews } from '../lib/useSeason.js';
import { buildNewsFeed } from '../lib/newsFeed.js';
import { getNow } from '../lib/now.js';
import { teamColor } from '../lib/teams.js';
import { timeAgo as ago } from '../lib/format.js';
import '../pages/News.css';

/** Home page: the five newest F1 stories (each whole box opens the article), with a link to the full News page. */
export default function LatestHeadlines({ season, count = 5 }) {
  const news = useNews();
  const stories = useMemo(() => buildNewsFeed(news.items, season).slice(0, count), [news.items, season, count]);
  const now = getNow();
  if (!news.loading && !stories.length) return null;
  return (
    <section className="panel headlines" aria-labelledby="headlines-h" data-testid="latest-headlines">
      <div className="headlines__head">
        <h2 id="headlines-h">Latest headlines</h2>
        <Link className="btn btn--outline btn--sm" to="/news">All news</Link>
      </div>
      {news.loading && <p className="muted">Loading news…</p>}
      <ol className="headlines__list">
        {stories.map((s) => (
          <li
            key={s.lead.link}
            className="headlines__item"
            // Edge and hover glow in the colour of who the story is about (site red when no one in particular).
            style={{ '--team': s.tags[0] ? teamColor(s.tags[0].team) : 'var(--line)', '--lift': s.tags[0] ? teamColor(s.tags[0].team) : 'var(--accent)' }}
            data-testid="headline"
          >
            <a href={s.lead.link} target="_blank" rel="noopener noreferrer">
              {s.lead.title}
              <span className="sr-only"> (opens {s.lead.source} in a new tab)</span>
            </a>
            <small className="muted">
              {s.lead.source} · <time dateTime={s.lead.date}>{ago(s.lead.date, now)}</time>
            </small>
          </li>
        ))}
      </ol>
    </section>
  );
}
