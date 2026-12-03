// Minimal response helpers that work with both Vercel's Node runtime and Vite's dev middleware.
export function sendJSON(res, status, body, { cacheSeconds = 3600 } = {}) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  if (status === 200) {
    // Cache at Vercel's CDN, and serve a stale copy while it refreshes in the background: for a
    // day normally, but only briefly when the cache is short (race weekends), so results stay fresh.
    const swr = cacheSeconds < 3600 ? cacheSeconds : 86400;
    res.setHeader('cache-control', `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${swr}`);
  } else {
    res.setHeader('cache-control', 'no-store');
  }
  res.end(JSON.stringify(body));
}

export function queryOf(req) {
  return new URL(req.url, 'http://localhost').searchParams;
}
