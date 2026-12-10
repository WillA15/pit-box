import { lazy, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import NotFound from './pages/NotFound.jsx';

// The home page is in the main bundle so it draws at once; every other page is its own file,
// fetched the first time it's opened (or sooner: see the preload below).
const pages = {
  standings: () => import('./pages/Standings.jsx'),
  schedule: () => import('./pages/Schedule.jsx'),
  tracks: () => import('./pages/Tracks.jsx'),
  trackDetail: () => import('./pages/TrackDetail.jsx'),
  drivers: () => import('./pages/Drivers.jsx'),
  constructors: () => import('./pages/Constructors.jsx'),
  pitWall: () => import('./pages/PitWall.jsx'),
  news: () => import('./pages/News.jsx'),
  login: () => import('./pages/Login.jsx'),
  privacy: () => import('./pages/Privacy.jsx'),
};
const Standings = lazy(pages.standings);
const Schedule = lazy(pages.schedule);
const Tracks = lazy(pages.tracks);
const TrackDetail = lazy(pages.trackDetail);
const Drivers = lazy(pages.drivers);
const Constructors = lazy(pages.constructors);
const PitWall = lazy(pages.pitWall);
const News = lazy(pages.news);
const Login = lazy(pages.login);
const Privacy = lazy(pages.privacy);

/** Once the first page has drawn, fetch the other pages in the background so tab changes stay instant. */
function usePreloadPages() {
  useEffect(() => {
    const load = () => Object.values(pages).forEach((page) => page().catch(() => { /* retried on open */ }));
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(load, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(load, 1500);
    return () => clearTimeout(id);
  }, []);
}

export default function App() {
  usePreloadPages();
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="standings" element={<Standings />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="tracks" element={<Tracks />} />
        <Route path="tracks/:round" element={<TrackDetail />} />
        <Route path="drivers" element={<Drivers />} />
        <Route path="drivers/:driverId" element={<Drivers />} />
        <Route path="constructors" element={<Constructors />} />
        <Route path="constructors/:teamId" element={<Constructors />} />
        <Route path="news" element={<News />} />
        <Route path="pit-wall" element={<PitWall />} />
        <Route path="login" element={<Login />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
