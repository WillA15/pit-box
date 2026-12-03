import { test, expect } from '@playwright/test';
import { mainNav } from './nav.js';

// Block the live API so tests run on the bundled snapshot: fast and deterministic.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

test('landing page loads season data from the snapshot fallback', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Pit Box');
  await expect(page.locator('.landing__foot').getByText(/^Results through .+ \(R\d+\) · Checked /)).toBeVisible();
  await expect(page.getByText(/rounds complete/)).toBeVisible();
});

test('every main tab is reachable from the nav', async ({ page }) => {
  await page.goto('/');
  for (const [label, heading] of [
    ['Standings', 'Standings'],
    ['Schedule', 'Schedule'],
    ['Tracks', 'Tracks'],
    ['Drivers', 'Drivers'],
    ['News', 'News'],
    ['My Pit Wall', 'My Pit Wall'],
  ]) {
    await (await mainNav(page)).getByRole('link', { name: label }).click();
    await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText(heading);
  }
});

test('unknown routes show the not-found page', async ({ page }) => {
  await page.goto('/nope');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Off track');
});

test('each page has its own document title', async ({ page }) => {
  const titles = [];
  for (const [path, pattern] of [['/standings', /Standings/], ['/tracks/1', /Australian Grand Prix/], ['/drivers/antonelli', /Antonelli/]]) {
    await page.goto(path);
    // Titles for data-driven pages are set once the season data has loaded.
    await expect(page).toHaveTitle(pattern);
    titles.push(await page.title());
  }
  expect(new Set(titles).size).toBe(3);
});
