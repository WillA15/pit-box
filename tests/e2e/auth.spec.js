import { test, expect } from '@playwright/test';
import { mainNav } from './nav.js';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

const account = (page) => page.getByRole('button', { name: /^(Login|Account: .+)$/ });

test('logged out, My Pit Wall explains itself and offers log in and sign up', async ({ page }) => {
  await page.goto('/pit-wall');
  const gate = page.getByRole('dialog', { name: 'Your race weekend, your way' });
  await expect(gate).toBeVisible();
  await expect(gate).toContainText('My Pit Wall is your own dashboard');
  await expect(gate).toContainText("accounts aren't really saved yet");
  await expect(gate.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/login?mode=signup&next=%2Fpit-wall');
  await gate.getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fpit-wall$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Log in');
  await expect(page.getByText("accounts aren't really saved yet")).toBeVisible();
});

test('sign up from the pit wall, then log out and back in to the same follows', async ({ page }) => {
  await page.goto('/pit-wall');
  await page.getByRole('dialog').getByRole('link', { name: 'Sign up' }).click();
  await page.getByLabel('Username').fill('lights_out');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(/at least 8 characters/);
  await page.getByLabel('Password').fill('boxboxbox');
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();

  await expect(page).toHaveURL(/\/pit-wall$/);
  await expect(page.getByRole('heading', { name: 'Build your pit wall' })).toBeVisible();
  await page.getByRole('button', { name: 'Norris', exact: true }).click();
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);

  // Log out from the menu (phones) or the account box (wider screens).
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) {
    await toggle.click();
    await page.getByRole('button', { name: /Log out/ }).click();
  } else {
    await expect(account(page)).toHaveText('lights_out');
    await account(page).click();
    await page.getByRole('dialog', { name: 'Your account' }).getByRole('button', { name: 'Log out' }).click();
  }
  await expect(page.getByRole('dialog', { name: 'Your race weekend, your way' })).toBeVisible();

  await page.getByRole('link', { name: 'Log in' }).click();
  await page.getByLabel('Username').fill('Lights_Out');
  await page.getByLabel('Password').fill('anything1');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/pit-wall$/);
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  await expect(page.getByTestId('pw-driver')).toContainText('Lando Norris');
});

test('the top-bar login box logs in, signs up and turns LOGIN into the username', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use the menu instead of the top-bar box.');
  await page.goto('/standings');
  await expect(account(page)).toHaveText('Login');
  await expect(account(page)).toHaveCSS('text-transform', 'uppercase');
  await account(page).click();
  const box = page.getByRole('dialog', { name: 'Log in' });
  await expect(box.getByLabel('Username')).toBeFocused();
  await expect(box).toContainText("accounts aren't really saved yet");
  await box.getByLabel('Username').fill('nobody');
  await box.getByLabel('Password').fill('whatever1');
  await box.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(box.getByRole('alert')).toHaveText(/No account with that username/);

  // Same box, switched to sign up; what was typed is kept.
  await box.getByRole('button', { name: 'Sign up' }).click();
  const signUp = page.getByRole('dialog', { name: 'Sign up' });
  await expect(signUp.getByLabel('Username')).toHaveValue('nobody');
  await expect(signUp).toContainText("accounts aren't really saved yet");
  await signUp.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(signUp).toBeHidden();
  await expect(account(page)).toHaveText('nobody');
  await expect(page).toHaveURL(/\/standings$/);

  // Escape closes the box.
  await account(page).click();
  await expect(page.getByRole('dialog', { name: 'Your account' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Your account' })).toBeHidden();
});

test('phones log in from the menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wider screens use the top-bar box.');
  await page.goto('/tracks');
  await (await mainNav(page)).getByRole('link', { name: 'Login' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Ftracks$/);
});

test('?next= only goes to pages on this site', async ({ page }) => {
  await page.goto('/login?mode=signup&next=//evil.example');
  await page.getByLabel('Username').fill('safe_user');
  await page.getByLabel('Password').fill('password1');
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await expect(page).toHaveURL(/\/pit-wall$/);
});
