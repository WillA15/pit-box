import { test, expect } from '@playwright/test';
import { NOW, next } from './season-data.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

// Logged in as a test account that follows these drivers and teams.
const follow = (page, drivers = [], teams = []) =>
  // Only seed once, so changes made during the test survive later navigations.
  page.addInitScript(([d, t]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('pitbox.session.v2', JSON.stringify({ id: 'tester', name: 'Tester' }));
      localStorage.setItem('pitbox.bookmarks.v1:tester', JSON.stringify({ drivers: d, teams: t }));
      sessionStorage.setItem('seeded', '1');
    }
  }, [drivers, teams]);

test('empty pit wall invites you to follow, and quick-pick builds it', async ({ page }) => {
  await follow(page);
  await page.goto('/pit-wall');
  await expect(page.getByRole('heading', { name: 'Build your pit wall' })).toBeVisible();
  await page.getByRole('button', { name: 'Verstappen', exact: true }).click();
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  await expect(page.getByTestId('pw-driver')).toContainText('Max Verstappen');
  // Add more without leaving the page.
  await page.getByRole('button', { name: '+ Add more' }).click();
  await page.locator('.pw-pick').getByRole('button', { name: 'Ferrari', exact: true }).click();
  await expect(page.getByTestId('pw-team')).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  await expect(page.getByTestId('pw-team')).toHaveCount(1);
});

test('driver and team cards show standings, latest race and form', async ({ page }) => {
  await follow(page, ['antonelli', 'hamilton'], ['mercedes']);
  const season = await (await page.request.get('/data/season.json')).json();
  const ant = season.driverStandings.find((s) => s.driverId === 'antonelli');
  await page.goto('/pit-wall');
  const card = page.getByTestId('pw-driver').filter({ hasText: 'Antonelli' });
  await expect(card).toContainText(`P${ant.pos}`);
  await expect(card).toContainText(String(ant.points));
  await expect(card.getByLabel('Last five results').locator('li')).toHaveCount(5);
  await expect(page.getByTestId('pw-team')).toContainText('Mercedes');
  await expect(page.getByText('Points race')).toBeVisible();
  await expect(page.getByRole('timer')).toBeVisible();
});

test('your news lists stories about what you follow, linking out', async ({ page }) => {
  await follow(page, ['antonelli'], []);
  await page.goto('/pit-wall');
  const items = page.getByTestId('pw-news');
  await expect(items.first()).toBeVisible();
  await expect(items.first()).toContainText('Antonelli');
  await expect(items.first().getByRole('link')).toHaveAttribute('target', '_blank');
});

test('each news box opens its story from anywhere and rises in its team colour', async ({ page, context, isMobile }) => {
  await follow(page, ['antonelli'], []);
  await page.goto('/pit-wall');
  const item = page.getByTestId('pw-news').first();
  await expect(item).toBeVisible();
  const href = await item.getByRole('link').getAttribute('href');
  await context.route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ body: 'article' }));
  await item.scrollIntoViewIfNeeded();
  const box = await item.locator('small').boundingBox(); // the source line, not the headline
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)]);
  expect(popup.url()).toBe(href);
  await popup.close();
  const mercedes = 'rgb(0, 215, 182)';
  await expect(item.locator('.pw-news__about')).toHaveCSS('color', mercedes);
  if (!isMobile) {
    await item.hover();
    await expect(item).toHaveCSS('translate', '0px -6px');
    await expect(item.getByRole('link')).toHaveCSS('color', mercedes);
    expect((await item.evaluate((el) => getComputedStyle(el).boxShadow)).startsWith(mercedes)).toBe(true);
  }
});

test('unfollowing and clearing all', async ({ page }) => {
  await follow(page, ['antonelli', 'russell'], ['ferrari']);
  await page.goto('/pit-wall');
  await page.getByRole('button', { name: 'Unfollow Andrea Kimi Antonelli' }).click();
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear all' }).click();
  await page.getByRole('button', { name: 'Tap again to clear all' }).click();
  await expect(page.getByRole('heading', { name: 'Build your pit wall' })).toBeVisible();
});

test('landing page previews the pit wall', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Build my pit wall' })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('pitbox.bookmarks.v1', JSON.stringify({ drivers: ['norris'], teams: ['mclaren'] })));
  await page.reload();
  const preview = page.getByTestId('pit-wall-preview');
  await expect(preview).toContainText('Norris');
  await expect(preview).toContainText('McLaren');
});

test('follows are highlighted on other pages, and teams can be followed from a profile', async ({ page }) => {
  await follow(page, ['max_verstappen'], []);
  await page.goto('/tracks/19');
  await expect(page.getByTestId('race-row').filter({ hasText: 'Max Verstappen' }).getByRole('img', { name: 'You follow this driver' })).toBeVisible();
  await expect(page.locator('.start-grid__box.is-followed--driver')).toHaveCount(1);
  // Followed drivers in the grid are marked by gold text only, with no outline.
  await expect(page.locator('.start-grid__box.is-followed--driver')).toHaveCSS('box-shadow', 'none');
  await page.goto('/drivers/leclerc');
  await page.getByRole('button', { name: /Follow Ferrari/ }).click();
  await page.goto('/tracks/19');
  await expect(page.getByTestId('race-row').filter({ hasText: 'Charles Leclerc' }).getByRole('img', { name: 'You follow this team' })).toBeVisible();
  await page.goto('/schedule');
  await expect(page.locator('.podium-chip.is-followed').first()).toBeVisible();
});

test('clicking anywhere on a driver card opens that driver, but the star still just unfollows', async ({ page }) => {
  await follow(page, ['antonelli', 'hamilton']);
  await page.goto('/pit-wall');
  const card = page.getByTestId('pw-driver').filter({ hasText: 'Hamilton' });
  await card.locator('.follow-star').click();
  await expect(page).toHaveURL(/\/pit-wall$/);
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  // Click the Recent Placements row, well away from the name.
  // The card's link covers it, so click by position (as a user would) rather than on the list element.
  const form = page.getByTestId('pw-driver').getByLabel('Last five results');
  await form.scrollIntoViewIfNeeded();
  const box = await form.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/drivers\/antonelli$/);
});

test('the whole team card opens the team page, but its Profile buttons open the drivers', async ({ page }) => {
  await follow(page, [], ['mercedes']);
  await page.goto('/pit-wall');
  const card = page.getByTestId('pw-team');
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('link', { name: /^Profile:/ }).first().click();
  await expect(page).toHaveURL(/\/drivers\/[a-z_]+$/);
  await page.goBack();
  const nums = page.getByTestId('pw-team').locator('.pw-card__nums');
  await nums.scrollIntoViewIfNeeded();
  const box = await nums.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/constructors\/mercedes$/);
});

test('the pit wall counts down to the next session and lists the weekend', async ({ page }) => {
  await follow(page, ['antonelli']);
  await page.goto(`/pit-wall?now=${NOW}`);
  const nextUp = page.getByTestId('next-up');
  await expect(nextUp.getByRole('timer')).toHaveAccessibleName(new RegExp(`^${next.sessions[0].name} in`));
  await expect(nextUp.locator('.sessions__row')).toHaveCount(next.sessions.length);
});
