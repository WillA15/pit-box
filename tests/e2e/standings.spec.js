import { test, expect } from '@playwright/test';
import { latest, completedCount, driverCount, constructorCount, season } from './season-data.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/standings');
  await expect(page.getByTestId('standings-row').first()).toBeVisible();
});

// Phones pick a round from a menu; wider screens click its stop on the track.
const pickRound = (page, isMobile, round) => (isMobile
  ? page.getByLabel('Round', { exact: true }).selectOption(String(round - 1))
  : page.getByRole('button', { name: new RegExp(`^Round ${round}:`) }).click());

const firstName = (page) => page.getByTestId('standings-row').first().locator('.standings__name a, .standings__name').first();

test('shows drivers then constructors', async ({ page }) => {
  await expect(page.getByTestId('standings-row')).toHaveCount(driverCount);
  await page.getByRole('button', { name: 'Constructors' }).click();
  await expect(page.getByTestId('standings-row')).toHaveCount(constructorCount);
  await expect(page.getByTestId('standings-row').first()).toContainText(season.constructors[season.constructorStandings[0].constructorId].name);
});

test('round picker rewinds the championship', async ({ page, isMobile }) => {
  const latestLeader = await firstName(page).innerText();
  await pickRound(page, isMobile, 1);
  await expect(page.getByText('After round 1', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Australian Grand Prix' })).toBeVisible();
  // Round 1 has fewer points on the board than the latest round.
  const pts = Number(await page.getByTestId('standings-row').first().locator('.standings__pts').innerText());
  expect(pts).toBeLessThanOrEqual(25 + 8);
  expect(latestLeader).toBeTruthy();
});

test('keyboard arrows step a whole round at a time', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use the round menu instead of the stops.');
  await page.getByRole('button', { name: new RegExp(`^Round ${latest.round}:`) }).focus();
  await page.keyboard.press('Home');
  await expect(page.getByRole('button', { name: /^Round 1:/ })).toBeFocused();
  await expect(page.getByText('After round 1', { exact: true })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('After round 2', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Round 2:/ })).toHaveAttribute('aria-pressed', 'true');
});

test('dragging along the track snaps to rounds', async ({ page }) => {
  const track = page.getByRole('group', { name: 'Choose a round' });
  const box = await track.boundingBox();
  await page.mouse.move(box.x + box.width - 5, box.y + 20);
  await page.mouse.down();
  // Drag to the 3rd of the completed-round columns.
  await page.mouse.move(box.x + (box.width / completedCount) * 2.5, box.y + 20, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText('After round 3', { exact: true })).toBeVisible();
});

test('phones step through rounds with big buttons and a race menu', async ({ page, isMobile }) => {
  const menu = page.getByLabel('Round', { exact: true });
  const prev = page.getByRole('button', { name: 'Previous round' });
  const next = page.getByRole('button', { name: 'Next round' });
  if (!isMobile) {
    await expect(menu).toBeHidden();
    await expect(prev).toBeHidden();
    return;
  }
  await expect(next).toBeDisabled();
  for (const el of [prev, next, menu]) {
    const box = await el.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await prev.click();
  await expect(page.getByText(`After round ${latest.round - 1}`, { exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByText(`After round ${latest.round}`, { exact: true })).toBeVisible();
  // Three quick taps go back three rounds, even while the bar is still moving.
  await page.waitForTimeout(1000);
  await prev.evaluate(async (el) => { for (let i = 0; i < 3; i++) { el.click(); await new Promise((r) => setTimeout(r, 60)); } });
  await expect(menu).toHaveValue(String(latest.round - 4));
  await expect(page.getByText(`After round ${latest.round - 3}`, { exact: true })).toBeVisible();
  // The bar's thumb is outlined in yellow on sprint weekends, white otherwise.
  const thumb = page.locator('.round-track__thumb');
  await menu.selectOption({ label: 'R2 · Chinese (Sprint)' });
  await expect(thumb).toHaveCSS('border-top-color', 'rgb(255, 197, 61)');
  await menu.selectOption({ label: 'R1 · Australian' });
  await expect(thumb).toHaveCSS('border-top-color', 'rgb(244, 245, 247)');
  await expect(page.getByText('After round 1', { exact: true })).toBeVisible();
  await expect(prev).toBeDisabled();
  await expect(page.locator('.round-track__stop').first()).toBeHidden();
});

test('replay plays race by race, with a speed control', async ({ page }) => {
  await page.getByRole('button', { name: '2×' }).click();
  await expect(page.getByRole('button', { name: '2×' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Replay season/ }).click();
  await expect(page.getByRole('button', { name: /Pause/ })).toBeVisible();
  await expect(page.getByText('After round 4', { exact: true })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: /Pause/ }).click();
  await expect(page.getByRole('button', { name: /Replay season/ })).toBeVisible();
});

test('following a driver persists and powers the followed filter', async ({ page }) => {
  await page.getByRole('button', { name: 'Follow Lando Norris' }).click();
  await expect(page.getByRole('button', { name: 'Unfollow Lando Norris' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  const filter = page.getByRole('button', { name: 'Following', exact: true });
  await filter.click();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('standings-row')).toHaveCount(1);
  await expect(page.getByTestId('standings-row')).toContainText('Lando Norris');
  // Constructors list has its own bookmarks: none yet, so the filter goes off and the popup opens.
  await page.getByRole('button', { name: 'Constructors' }).click();
  await expect(page.locator('p.panel', { hasText: /aren't following any teams/ })).toBeVisible();
  await filter.click(); // turn it off
  await filter.click();
  await expect(page.getByRole('dialog', { name: "You aren't following any teams yet" })).toBeVisible();
});

test('the thumb and fill line up with the selected round dot', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use the round menu instead of the stops.');
  for (const round of [1, 7, 13, latest.round]) {
    await page.getByRole('button', { name: new RegExp(`^Round ${round}:`) }).click();
    await page.waitForTimeout(1000); // let the snap animation finish
    const m = await page.evaluate((i) => {
      const c = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
      const dot = c(document.querySelectorAll('.round-track__dot')[i]);
      const thumb = c(document.querySelector('.round-track__thumb'));
      const fill = document.querySelector('.round-track__fill').getBoundingClientRect();
      return { dx: thumb.x - dot.x, dy: thumb.y - dot.y, fill: fill.right - dot.x };
    }, round - 1);
    expect(Math.abs(m.dx), `round ${round} x`).toBeLessThan(0.5);
    expect(Math.abs(m.dy), `round ${round} y`).toBeLessThan(0.5);
    expect(Math.abs(m.fill), `round ${round} fill`).toBeLessThan(0.5);
  }
});

test('opens on the latest round', async ({ page, isMobile }) => {
  await expect(page.getByText(`After round ${latest.round}`, { exact: true })).toBeVisible();
  if (isMobile) await expect(page.getByLabel('Round', { exact: true })).toHaveValue(String(latest.round - 1));
  else await expect(page.getByRole('button', { name: new RegExp(`^Round ${latest.round}:`) })).toHaveAttribute('aria-pressed', 'true');
});

test('champion trophy appears from the clinching round onwards', async ({ page, isMobile }) => {
  const trophy = page.getByRole('img', { name: /Drivers' World Champion, clinched at the Mexico City Grand Prix/ });
  await expect(trophy).toHaveCount(1);
  await expect(page.getByTestId('standings-row').first()).toContainText('Antonelli');
  await expect(page.getByTestId('standings-row').first().getByRole('img', { name: /World Champion/ })).toBeVisible();
  await pickRound(page, isMobile, 18);
  await expect(page.getByText('After round 18', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: /World Champion/ })).toHaveCount(0);
  // No constructors' champion yet: that title was clinched at a later round than 19.
  await pickRound(page, isMobile, 19);
  await page.getByRole('button', { name: 'Constructors' }).click();
  await expect(page.getByRole('img', { name: /World Champion/ })).toHaveCount(0);
});

test('the race name links to its track page, rising and turning red on hover', async ({ page, isMobile }) => {
  const link = page.locator('.round-slider__race-link');
  await expect(link).toHaveText(latest.name);
  if (!isMobile) {
    await link.hover();
    await expect.poll(() => link.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(255, 77, 69)');
    await expect.poll(() => link.evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');
  }
  // Picking another round changes where it goes.
  await pickRound(page, isMobile, 6);
  await expect(link).toHaveText('Monaco Grand Prix');
  await link.click();
  await expect(page).toHaveURL(/\/tracks\/6$/);
});

test('driver and team rows rise on hover with a glow in their team colour', async ({ page, isMobile }) => {
  test.skip(isMobile, 'No hover on phones.');
  const check = async (row) => {
    await row.scrollIntoViewIfNeeded();
    await row.locator('.standings__pts').hover({ force: true }); // the row's link covers this cell
    await expect(row).toHaveCSS('translate', '0px -6px');
    // The first shadow is the underglow, drawn in the row's own --team colour.
    const { team, shadow } = await row.evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = getComputedStyle(el).getPropertyValue('--team');
      el.append(probe);
      const team = getComputedStyle(probe).color;
      probe.remove();
      return { team, shadow: getComputedStyle(el).boxShadow };
    });
    expect(shadow.startsWith(team)).toBe(true);
    // The name turns the same colour as the glow.
    await expect(row.locator('.standings__link')).toHaveCSS('color', team);
  };
  const rows = page.getByTestId('standings-row');
  await check(rows.nth(0));
  await check(rows.nth(4));
  await page.getByRole('button', { name: 'Constructors' }).click();
  await expect(rows).toHaveCount(constructorCount);
  await check(rows.nth(1));
});

test('clicking anywhere on a row opens that driver or team; the star still only follows', async ({ page }) => {
  const rows = page.getByTestId('standings-row');
  const row = rows.nth(2);
  const to = await row.locator('.standings__link').getAttribute('href');
  expect(to).toMatch(/^\/drivers\//);
  await row.locator('.follow-star').click();
  await expect(page).toHaveURL(/\/standings/);
  await row.locator('.follow-star').click(); // unfollow again
  await row.locator('.standings__pts').click({ force: true }); // lands on the link over the cell
  await expect(page).toHaveURL(new RegExp(`${to}$`));

  await page.goto('/standings?view=constructors');
  const team = rows.nth(1);
  const teamTo = await team.locator('.standings__link').getAttribute('href');
  expect(teamTo).toMatch(/^\/constructors\//);
  await team.locator('.standings__gap').click({ force: true });
  await expect(page).toHaveURL(new RegExp(`${teamTo}$`));
});

test('Following with nothing followed opens the Pit Wall popup', async ({ page }) => {
  const filter = page.getByRole('button', { name: 'Following', exact: true });
  await expect(filter).toHaveClass(/btn--outline/);
  await filter.click();
  const dialog = page.getByRole('dialog', { name: 'Your Pit Wall is empty' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Build your Pit Wall' })).toHaveClass(/btn--primary/);
  await dialog.getByRole('button', { name: 'Show everyone' }).click();
  await expect(dialog).toBeHidden();
  await expect(filter).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('standings-row')).toHaveCount(driverCount);
  await filter.click();
  await dialog.getByRole('link', { name: 'Build your Pit Wall' }).click();
  await expect(page).toHaveURL(/\/pit-wall$/);
});

test('Following drivers with only a team followed opens the popup', async ({ page }) => {
  await page.goto('/standings?view=constructors');
  await page.getByTestId('standings-row').first().locator('.follow-star').click();
  await page.getByRole('button', { name: 'Drivers' }).click();
  await expect(page.getByTestId('standings-row')).toHaveCount(driverCount);
  const filter = page.getByRole('button', { name: 'Following', exact: true });
  await filter.click();
  const dialog = page.getByRole('dialog', { name: "You aren't following any drivers yet" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Show everyone' }).click();
  await expect(filter).toHaveAttribute('aria-pressed', 'false');
});
