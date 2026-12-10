import { test, expect } from '@playwright/test';
import { mainNav } from './nav.js';
import { latest } from './season-data.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

const back = (page) => page.getByRole('button', { name: /^Back to (?!top$)/ });

test('no back button on the first page you open', async ({ page }) => {
  await page.goto('/standings');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Standings');
  await expect(back(page)).toHaveCount(0);
});

test('standings → track page → back to standings', async ({ page }) => {
  await page.goto('/standings');
  await page.locator('.round-slider__race-link').click();
  await expect(page).toHaveURL(new RegExp(`/tracks/${latest.round}$`));
  await expect(back(page)).toHaveText('Back to Standings');
  await back(page).click();
  await expect(page).toHaveURL(/\/standings$/);
  await expect(back(page)).toHaveCount(0);
});

test('names the previous race or driver, and walks back through several pages', async ({ page }) => {
  await page.goto('/schedule');
  await page.getByTestId('schedule-row').filter({ hasText: latest.name }).getByRole('link').click();
  await expect(back(page)).toHaveText('Back to Schedule');
  await page.getByTestId('race-row').first().locator('.rt-strategy').click();
  await expect(page).toHaveURL(new RegExp(`/drivers/${latest.results[0].driverId}$`));
  await expect(back(page)).toHaveText(`Back to ${latest.name}`);
  await back(page).click();
  await expect(page).toHaveURL(new RegExp(`/tracks/${latest.round}$`));
  await expect(back(page)).toHaveText('Back to Schedule');
});

test('switching the Sprint tab does not count as a new page', async ({ page }) => {
  await page.goto('/tracks');
  await page.getByTestId('track-card').filter({ hasText: 'Singapore' }).click();
  await page.getByRole('tab', { name: 'Sprint' }).click();
  await expect(page).toHaveURL(/tab=sprint/);
  await back(page).click();
  await expect(page).toHaveURL(/\/tracks$/);
});

test('the browser back button and ours stay in step', async ({ page }) => {
  await page.goto('/');
  await (await mainNav(page)).getByRole('link', { name: 'Standings' }).click();
  await expect(back(page)).toHaveText('Back to Home');
  await (await mainNav(page)).getByRole('link', { name: 'Tracks' }).click();
  await expect(back(page)).toHaveText('Back to Standings');
  await page.goBack();
  await expect(page).toHaveURL(/\/standings$/);
  await expect(back(page)).toHaveText('Back to Home');
});

// Wait for the new page to draw and reach the top, then keep checking for a while,
// so a late browser scroll "restore" would still be caught.
// Scroll down and wait until the scroll has finished moving (a person reads before pressing Back).
const scrollDown = async (page, px) => {
  let last = -1;
  await expect.poll(async () => {
    const y = await page.evaluate(() => Math.round(window.scrollY));
    // Scroll again if it didn't take: a page that's still drawing can swallow it.
    if (y <= 300 && (last === -1 || y === last)) await page.mouse.wheel(0, px);
    const still = y === last && y > 300;
    last = y;
    return still;
  }, { intervals: [150] }).toBe(true);
};

const settledScroll = async (page) => {
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(0);
  const seen = [];
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(150);
    seen.push(await page.evaluate(() => Math.round(window.scrollY)));
  }
  return Math.max(...seen);
};

test('going back always lands at the top of the previous page', async ({ page }) => {
  // Standings → track → back.
  await page.goto('/standings');
  await expect(page.getByTestId('standings-row').first()).toBeVisible();
  await scrollDown(page, 1500);
  await page.locator('.round-slider__race-link').evaluate((a) => a.click());
  await expect(page).toHaveURL(new RegExp(`/tracks/${latest.round}$`));
  expect(await settledScroll(page)).toBe(0); // new page starts at the top too
  await scrollDown(page, 2000);
  await back(page).click();
  await expect(page).toHaveURL(/\/standings$/);
  expect(await settledScroll(page)).toBe(0);

  // Track → driver profile (clicked from far down the results) → back.
  await page.goto(`/tracks/${latest.round}`);
  await page.getByTestId('race-row').nth(15).scrollIntoViewIfNeeded();
  await page.getByTestId('race-row').nth(15).locator('.rt-strategy').click();
  await expect(page).toHaveURL(/\/drivers\//);
  await scrollDown(page, 1500);
  await back(page).click();
  await expect(page).toHaveURL(new RegExp(`/tracks/${latest.round}$`));
  expect(await settledScroll(page)).toBe(0);

  // The browser's own back button behaves the same way.
  await page.goForward();
  await scrollDown(page, 1500);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/tracks/${latest.round}$`));
  expect(await settledScroll(page)).toBe(0);
});

test('the home page never shows a back button', async ({ page }) => {
  await page.goto('/standings');
  await page.getByRole('link', { name: 'Pit Box home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(back(page)).toHaveCount(0);
});

test('back to top returns to the top of the page', async ({ page }) => {
  await page.goto('/standings'); // a long page whatever point the season is at
  await expect(page.getByTestId('standings-row').first()).toBeVisible(); // the page has drawn
  const btn = page.getByRole('button', { name: 'Back to top' });
  await btn.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
  await btn.click();
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(0);
});
