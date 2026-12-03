import { test, expect } from '@playwright/test';
import { mainNav } from './nav.js';

// Block the live API so tests run on the bundled snapshot (news comes from the saved archive).
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

test('the News tab lists stories newest first, each linking out', async ({ page }) => {
  await page.goto('/');
  await (await mainNav(page)).getByRole('link', { name: 'News' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('News');
  const stories = page.getByTestId('news-story');
  await expect(stories.first()).toBeVisible();
  await expect(stories.first().getByRole('heading').getByRole('link')).toHaveAttribute('target', '_blank');
  const times = await stories.locator('time').evaluateAll((els) => els.map((e) => Date.parse(e.getAttribute('datetime'))));
  expect(times).toEqual([...times].sort((a, b) => b - a));
});

test('filter by team keeps the choice in the address, and tags open profiles', async ({ page }) => {
  await page.goto('/news');
  await page.getByLabel('Team').selectOption('mercedes');
  await expect(page).toHaveURL(/\/news\?team=mercedes$/);
  const first = page.getByTestId('news-story').first();
  await expect(first).toBeVisible();
  const tags = first.locator('.news-feed__tag');
  await expect(tags.first()).toBeVisible();
  await page.getByRole('button', { name: 'All stories' }).click();
  await expect(page).toHaveURL(/\/news$/);
});

test('team and driver filters work together and stay in the address', async ({ page }) => {
  await page.goto('/news');
  await page.getByLabel('Team').selectOption('ferrari');
  await page.getByLabel('Driver').selectOption('hamilton');
  await expect(page).toHaveURL(/\/news\?team=ferrari&driver=hamilton$/);
  const stories = page.getByTestId('news-story');
  await expect(stories.first()).toBeVisible();
  for (const story of await stories.all()) await expect(story.locator('.news-feed__tag', { hasText: 'Hamilton' })).toBeVisible();
  await page.getByLabel('Team').selectOption('');
  await expect(page).toHaveURL(/\/news\?driver=hamilton$/);
  await expect(page.getByLabel('Driver')).toHaveValue('hamilton');
  await page.getByRole('button', { name: 'All stories' }).click();
  await expect(page).toHaveURL(/\/news$/);
  await expect(page.getByLabel('Driver')).toHaveValue('');

  // Both picked in the same instant (faster than any person): neither choice is lost.
  await page.evaluate(() => {
    const [team, driver] = document.querySelectorAll('.news__team select');
    const set = (el, v) => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    set(team, 'mclaren');
    set(driver, 'norris');
  });
  await expect(page).toHaveURL(/\/news\?team=mclaren&driver=norris$/);
});

test('Following with nothing followed opens a popup pointing to the Pit Wall', async ({ page }) => {
  await page.goto('/news');
  await page.getByRole('button', { name: 'Following' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your Pit Wall is empty' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Build your Pit Wall' })).toHaveClass(/btn--primary/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/news$/);
  await page.getByRole('button', { name: 'Following' }).click();
  await dialog.getByRole('link', { name: 'Build your Pit Wall' }).click();
  await expect(page).toHaveURL(/\/pit-wall$/);
});

test('Following shows stories about what you follow', async ({ page }) => {
  await page.goto('/news?show=following');
  await page.evaluate(() => localStorage.setItem('pitbox.bookmarks.v1', JSON.stringify({ drivers: ['antonelli'], teams: [] })));
  await page.reload();
  const first = page.getByTestId('news-story').first();
  await expect(first).toBeVisible();
  await expect(first.locator('.news-feed__tag', { hasText: 'Antonelli' })).toBeVisible();
});

test('the home page shows the latest headlines with a link to all news', async ({ page }) => {
  await page.goto('/');
  const box = page.getByTestId('latest-headlines');
  await expect(box.getByRole('listitem')).toHaveCount(5);
  await box.getByRole('link', { name: 'All news' }).click();
  await expect(page).toHaveURL(/\/news$/);
});

test('clicking anywhere on a story box opens the article; tags still open profiles', async ({ page, context }) => {
  await page.goto('/news');
  const story = page.getByTestId('news-story').first();
  const href = await story.getByRole('heading').getByRole('link').getAttribute('href');
  // Block the outlet itself: only which address opens matters here.
  await context.route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ body: 'article' }));
  const box = await story.locator('.news-feed__meta').boundingBox(); // every story has this line
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
  ]);
  expect(popup.url()).toBe(href);
  await popup.close();

  const tagged = page.getByTestId('news-story').filter({ has: page.locator('.news-feed__tag') }).first();
  const tag = tagged.locator('.news-feed__tag').first();
  const to = await tag.getAttribute('href');
  await tag.click();
  await expect(page).toHaveURL(new RegExp(`${to}$`));
});

test('a story box lifts on hover', async ({ page, isMobile }) => {
  test.skip(isMobile, 'No hover on phones.');
  await page.goto('/news');
  const story = page.getByTestId('news-story').first();
  await story.hover();
  await expect(story).toHaveCSS('translate', '0px -6px');
});

test('each home headline is a whole clickable box that lifts on hover', async ({ page, context, isMobile }) => {
  await page.goto('/');
  const item = page.getByTestId('headline').first();
  const href = await item.getByRole('link').getAttribute('href');
  await context.route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ body: 'article' }));
  await item.scrollIntoViewIfNeeded();
  const box = await item.locator('small').boundingBox(); // the source line, not the title
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
  ]);
  expect(popup.url()).toBe(href);
  await popup.close();
  if (!isMobile) {
    await item.hover();
    await expect(item).toHaveCSS('translate', '0px -6px');
  }
});
