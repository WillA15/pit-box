// Looks up official highlight videos on the FORMULA 1 YouTube channel. Server-side only: used by
// /api/highlights (live) and scripts/highlights.mjs (which saves them to the repo).
import { matchesHighlight } from '../highlights.js';

const FEED = 'https://www.youtube.com/feeds/videos.xml?channel_id=UCB_qr75-ydFVKSF9Dmo6izg';

async function getText(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: {
      'accept-language': 'en-US,en;q=0.9',
      // Skip the EU cookie-consent interstitial (declines everything non-essential).
      cookie: 'SOCS=CAI',
      'user-agent': 'Mozilla/5.0 (pit-box highlights checker)',
    },
  });
  if (!res.ok) throw new Error(`YouTube HTTP ${res.status}`);
  return res.text();
}

/** Videos (id + title) in the channel's RSS feed. */
export function parseFeed(xml) {
  return [...xml.matchAll(/<entry>(.*?)<\/entry>/gs)].flatMap(([, e]) => {
    const id = e.match(/<yt:videoId>([\w-]+)</)?.[1];
    const title = e.match(/<title>(.*?)<\/title>/s)?.[1];
    return id && title ? [{ id, title }] : [];
  });
}

/** Every video (id + title) on a page of the F1 channel's search results. */
async function searchChannel(query) {
  const html = await getText(`https://www.youtube.com/@Formula1/search?query=${encodeURIComponent(query)}`);
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error('No search data in the YouTube page');
  const videos = [];
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    const v = o.videoRenderer;
    if (v?.videoId) videos.push({ id: v.videoId, title: v.title?.runs?.map((r) => r.text).join('') ?? v.title?.simpleText ?? '' });
    for (const k in o) walk(o[k]);
  })(JSON.parse(m[1]));
  return videos;
}

/**
 * Find the video for each { race, kind }. Tries the channel's feed of newest uploads first, then
 * searches the channel (the feed only holds 15 videos). Either one failing doesn't stop the other.
 * Resolves with [{ race, kind, video, error }]; video is undefined when it isn't posted yet.
 */
export async function findHighlights(sessions, season) {
  if (!sessions.length) return [];
  const feed = await getText(FEED).then(parseFeed).catch(() => []);
  return Promise.all(sessions.map(async ({ race, kind }) => {
    const pick = (videos) => videos.find((v) => matchesHighlight(v.title, race, kind, season));
    let video = pick(feed);
    let error;
    if (!video) {
      try {
        video = pick(await searchChannel(`${kind === 'sprint' ? 'Sprint' : 'Race'} Highlights ${season} ${race.name}`));
      } catch (err) { error = err; }
    }
    return { race, kind, video, error };
  }));
}
