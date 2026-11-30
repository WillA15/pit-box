import { test, expect } from '@playwright/test';
import { mainNav } from './nav.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

test('Constructors sits right after Drivers in the main nav', async ({ page }) => {
  await page.goto('/');
  const nav = await mainNav(page);
  const labels = await nav.getByRole('link').allInnerTexts();
  const i = labels.findIndex((t) => /^drivers$/i.test(t.trim()));
  expect(labels[i + 1]).toMatch(/constructors/i);
});

test('picker lists teams in championship order and opens a team', async ({ page }) => {
  const season = await (await page.request.get('/data/season.json')).json();
  await page.goto('/constructors');
  const cards = page.getByTestId('team-card');
  await expect(cards).toHaveCount(season.constructorStandings.length);
  await expect(cards.first()).toContainText(/mercedes/i);
  await expect(cards.first().getByRole('img', { name: 'Mercedes logo' })).toBeVisible();
  await page.getByRole('link', { name: 'Ferrari', exact: true }).click();
  await expect(page).toHaveURL(/\/constructors\/ferrari$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ferrari');
});

test('driver names on a team card open the driver profile', async ({ page }) => {
  await page.goto('/constructors');
  await page.getByTestId('team-card').first().getByRole('link', { name: 'George Russell' }).click();
  await expect(page).toHaveURL(/\/drivers\/russell$/);
});

test('team profile stats match the standings and every driver mention links to a profile', async ({ page }) => {
  const season = await (await page.request.get('/data/season.json')).json();
  const s = season.constructorStandings.find((x) => x.constructorId === 'mercedes');
  await page.goto('/constructors/mercedes');
  const tiles = page.locator('.driver__stats');
  await expect(tiles).toContainText(`P${s.pos}`);
  await expect(tiles).toContainText(`${s.points} points`);
  await expect(page.getByTestId('h2h')).toContainText(/Russell/);
  // a results row opens that round's track page
  await page.locator('.team-results__row').first().locator('.team-results__car').first().click();
  await expect(page).toHaveURL(/\/tracks\/1$/);
  // driver links in the hero open profiles, and the driver's team tag comes back to the team
  await page.goBack();
  await page.locator('.team__lineup').getByRole('link', { name: 'Andrea Kimi Antonelli' }).click();
  await expect(page).toHaveURL(/\/drivers\/antonelli$/);
  await page.getByRole('link', { name: 'Mercedes', exact: true }).first().click();
  await expect(page).toHaveURL(/\/constructors\/mercedes$/);
});
