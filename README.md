# Pit Box

Pit Box is a fan site for the 2026 Formula 1 season. It shows the championship standings, the race
calendar, a breakdown of each track and its tyre strategies, driver profiles, and a "Pit Wall" tab for
the drivers and teams you follow.

**Live site:** https://pit-box-orpin.vercel.app

This is an unofficial fan site. It is not associated with Formula 1 companies or the FIA.

## What is on each tab
- **Home:** the latest race result, the next race, and the championship leaders.
- **Standings:** driver and constructor tables, with how positions changed after each race.
- **Schedule:** every round of the season with session times shown in your own time zone. You can
  subscribe to the whole calendar (`/api/calendar`, which calendar apps re-check so moved sessions update
  by themselves) or download the remaining races as a calendar file.
- **Tracks:** a card for each circuit; open one for the circuit facts, the race result, tyre stints and a
  link to the official F1 highlights video. A Next Track button steps through the season in order.
- **Drivers:** a list of the grid and a profile page for each driver with season and career numbers.
- **Constructors:** each team's season, its drivers (including mid-season changes) and results by round.
- **News:** every story from the outlets, newest first, grouped when several cover the same thing, filterable
  by team or by who you follow. The home page shows the five latest headlines.
- **My Pit Wall:** your followed drivers and teams and the latest news about them. Anyone can follow (tap ☆);
  without an account follows are saved in the browser, and signing in with Google syncs them across devices.

## How data loads
The saved snapshot in `public/data/` draws at once, so the page is never empty. At the same time the
site asks the live API (`/api/season`, `/api/race`, `/api/news`, `/api/highlights`) and replaces the
snapshot when the live data arrives. If the snapshot has newer standings than the live reply, the snapshot is kept. While the
live request is still running, the page says it is checking for newer results. If both fail, the page
shows an error with a "Try again" button. An open tab checks again for fresh season data when you come
back to it after more than 10 minutes.

The home page is part of the main download; every other page is its own small file, fetched in the
background once the first page has drawn, so switching tabs doesn't wait on the network.

## Install, run, test
You need Node 22 or newer.

```bash
npm install
npm run dev        # dev server at http://localhost:5173 (the api/ functions run inside it)
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright), run against the snapshot data
npm run lint       # ESLint on src/ and api/
# .github/workflows/ci.yml runs lint, unit tests, build and browser tests on every push and PR
npm run build      # production build into dist/
```

## Google sign-in
Logging in is optional: it only syncs your follows across devices. It uses Google accounts only. The Google
button gives the page a signed ID token; `api/auth.js` checks it with Google and returns just the
account ID and first name, which the browser keeps.

Follows sync across devices through `api/follows.js`, backed by Upstash Redis (`api/_store.js`, added
from Vercel's Storage tab, which sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`). Signing in also
starts a session: the browser keeps a random token, and only its hash is stored, next to the account
ID. Without the store, sign-in still works and follows stay in the browser.

To turn it on, create an OAuth client ID in Google Cloud Console (APIs & Services > Credentials >
Create credentials > OAuth client ID > Web application) and add each address the site runs on as an
Authorized JavaScript origin (for example `http://localhost:5173` and the Vercel URL). Then set
`VITE_GOOGLE_CLIENT_ID` in `.env.local` (see `.env.example`) and in Vercel's Environment Variables,
and redeploy. Without it, the log in box says Google sign-in isn't set up.

## Refresh the snapshot after a race
A GitHub Actions workflow (`.github/workflows/snapshot.yml`) checks for new race or sprint results every
hour from Friday to Monday (UTC) and every 6 hours the rest of the week. When it finds some, it rebuilds
the snapshot and pushes it to `main`, which redeploys the site. With nothing new, it rechecks recent races
whose tyre data was incomplete. You can also start it with the "Run workflow" button on the Actions tab.

A second workflow (`.github/workflows/highlights.yml`) runs every hour, looks on the FORMULA 1 YouTube
channel for highlight videos of races and sprints that finished at least 2 hours earlier, and saves any
new ones to `public/data/highlights.json`. GitHub sometimes skips scheduled runs, so `/api/highlights`
also looks up the past week's videos live.

To refresh by hand instead:

```bash
npm run snapshot           # whole season
npm run snapshot -- 20     # season plus only round 20
npm run snapshot -- news   # only the news archive
```
After a manual refresh, check that `public/data/races/N.json` exists for every finished round, then
deploy.

## Preview a different date
Add `?now=` with a date to any page to see the site as it would look then, for example
`/?now=2026-11-08T12:00:00Z`. It is meant for previews and demos, and it works on the public site too.

## Built with
Vite, React, React Router, Framer Motion and Recharts. Serverless functions in `api/` (hosted on Vercel)
fetch and cache the data.

## Known limitations
- The snapshot is refreshed on a schedule, so it can be a few hours or more behind new results until
  the next successful run.
- A race that has no snapshot file shows "Loading" until the live request finishes, which can take several seconds.
- Tyre and stint data comes from OpenF1 and can be missing or incomplete for some races.
- News depends on the outlets' public feeds, so a feed that is down is simply skipped.
- The site is built for the 2026 season: the API functions, snapshot script and page text ask for 2026,
  so a new season needs those updated.

## Credits
- Results, schedule and standings: [Jolpica F1 API](https://github.com/jolpica/jolpica-f1).
- Tyre stints, pit stops and laps: [OpenF1](https://openf1.org).
- News headlines and links come from Autosport, Motorsport.com, BBC Sport, RaceFans and The Race. All
  stories belong to their publishers.
- Fonts: [Barlow and Barlow Condensed](https://github.com/jpt/barlow), used under the SIL Open Font
  License 1.1, served through the Fontsource packages.
- Flag artwork: [Twemoji](https://github.com/twitter/twemoji), packaged as a flags-only font by
  [country-flag-emoji-polyfill](https://github.com/talkjs/country-flag-emoji-polyfill). The polyfill's
  code is MIT licensed; the Twemoji artwork in its font is used under CC BY 4.0
  (https://creativecommons.org/licenses/by/4.0/).

## Copyright
The Pit Box code is not licensed for reuse.
