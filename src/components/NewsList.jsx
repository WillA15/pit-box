import { motion } from 'framer-motion';
import Icon from './Icon.jsx';

const ago = (iso, now) => {
  const h = Math.round((now - Date.parse(iso)) / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
};

/** "Trending stories" cards (styles in pages/Drivers.css). Each card opens the original article. */
export default function NewsList({ news, stories, now, empty }) {
  return (
    <section aria-labelledby="news-h">
      <h2 id="news-h">Trending stories</h2>
      {news.loading && <p className="muted">Loading news…</p>}
      {!news.loading && stories.length === 0 && <p className="panel muted">{empty}</p>}
      <ol className="news-grid">
        {stories.map((s, i) => (
          <motion.li key={s.lead.link} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <article className="news-card" data-testid="news-card">
              <p className="news-card__meta">
                <b>{s.lead.source}</b> · <time dateTime={s.lead.date}>{ago(s.lead.date, now)}</time>
                {s.outlets > 1 && <span className="news-card__trend" title="Covered by several outlets"><Icon name="flame" size={14} /> {s.outlets} outlets</span>}
              </p>
              <h3>
                <a href={s.lead.link} target="_blank" rel="noopener noreferrer">
                  {s.lead.title}
                  <span className="sr-only"> (opens {s.lead.source} in a new tab)</span>
                </a>
              </h3>
              {s.lead.summary && <p className="news-card__summary">{s.lead.summary}</p>}
              {s.alsoIn.length > 0 && <p className="news-card__also muted">Also covered by {s.alsoIn.join(', ')}</p>}
            </article>
          </motion.li>
        ))}
      </ol>
      <p className="source-note">
        Each story opens the original article. Sources: Autosport, Motorsport.com, BBC Sport, RaceFans and The Race.
        {news.source === 'snapshot' ? ' Showing saved stories (live feeds unavailable).' : ''}
      </p>
    </section>
  );
}
