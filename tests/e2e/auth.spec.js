import { test, expect } from '@playwright/test';
import { mainNav } from './nav.js';

// Stand-in for Google: a fake sign-in script whose button hands back a token, and an /api/auth
// that accepts it. Nothing here talks to Google.
async function fakeGoogle(page, { name = 'Lando', id = '1001' } = {}) {
  await page.route('https://accounts.google.com/gsi/client', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `window.google = { accounts: { id: {
      initialize(o) { window.__gsi = o; },
      renderButton(el) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = 'Sign in with Google';
        b.onclick = () => window.__gsi.callback({ credential: 'fake-token' });
        el.replaceChildren(b);
      },
      disableAutoSelect() { window.__gsiSignedOut = true; },
    } } };`,
  }));
  await page.route('**/api/auth', (route) => {
    const ok = route.request().method() === 'POST' && route.request().postDataJSON()?.credential === 'fake-token';
    return route.fulfill({ status: ok ? 200 : 401, json: ok ? { id, name } : { error: 'invalid_token' } });
  });
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

const account = (page) => page.getByRole('button', { name: /^(Login|Account: .+)$/ });

test('logged out, My Pit Wall works as a guest and offers an optional Google log in', async ({ page }) => {
  await fakeGoogle(page);
  await page.goto('/pit-wall');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Build your pit wall' })).toBeVisible();
  await page.getByRole('button', { name: 'Norris', exact: true }).click();
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  const sync = page.getByTestId('pw-sync');
  await expect(sync).toContainText('Saved in this browser');
  await sync.getByRole('link', { name: 'Log in with Google' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fpit-wall$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Log in');
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  // No username or password fields any more.
  await expect(page.getByLabel('Password')).toHaveCount(0);
});

test('guest follows move into the account on sign-in, and come back after logging out and in', async ({ page }) => {
  await fakeGoogle(page);
  await page.goto('/pit-wall');
  await page.getByRole('button', { name: 'Norris', exact: true }).click();
  await page.getByTestId('pw-sync').getByRole('link', { name: 'Log in with Google' }).click();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();

  await expect(page).toHaveURL(/\/pit-wall$/);
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  await expect(page.getByTestId('pw-driver')).toContainText('Lando Norris');
  // Only the account ID and first name are kept.
  expect(await page.evaluate(() => localStorage.getItem('pitbox.session.v2'))).toBe('{"id":"1001","name":"Lando"}');

  // Log out from the menu (phones) or the account box (wider screens).
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) {
    await toggle.click();
    await page.getByRole('button', { name: /Log out/ }).click();
  } else {
    await expect(account(page)).toHaveText('Lando');
    await account(page).click();
    await page.getByRole('dialog', { name: 'Your account' }).getByRole('button', { name: 'Log out' }).click();
  }
  // Logged out: an empty guest pit wall, not a log-in wall.
  await expect(page.getByRole('heading', { name: 'Build your pit wall' })).toBeVisible();

  await page.getByTestId('pw-sync').getByRole('link', { name: 'Log in with Google' }).click();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL(/\/pit-wall$/);
  await expect(page.getByTestId('pw-driver')).toHaveCount(1);
  await expect(page.getByTestId('pw-driver')).toContainText('Lando Norris');
});

test('a sign-in from before sync existed asks to sign in again, which turns sync on', async ({ page }) => {
  await fakeGoogle(page);
  // The site has a follows store: without a session it answers 401; with one, it keeps the list.
  let saved = { drivers: ['norris'], teams: [] };
  await page.route('**/api/follows', async (route) => {
    const req = route.request();
    if (!req.headers().authorization) return route.fulfill({ status: 401, json: { error: 'signed_out' } });
    if (req.method() === 'PUT') saved = req.postDataJSON();
    return route.fulfill({ json: saved });
  });
  await page.route('**/api/auth', (route) => route.fulfill({ json: { id: '1001', name: 'Lando', session: 'sess-1' } }));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem('pitbox.session.v2', JSON.stringify({ id: '1001', name: 'Lando' }));
    localStorage.setItem('pitbox.bookmarks.v1:1001', JSON.stringify({ drivers: ['norris'], teams: [] }));
    sessionStorage.setItem('seeded', '1');
  });
  await page.goto('/pit-wall');
  const sync = page.getByTestId('pw-sync');
  await expect(sync).toContainText('Sync is off on this device');
  await sync.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page.getByText(/saved to your account/)).toBeVisible();
  await expect(page.getByTestId('pw-sync')).toHaveCount(0);
  await expect(page.getByTestId('pw-driver')).toContainText('Lando Norris');
});

test('the top-bar login box signs in with Google and turns LOGIN into the first name', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use the menu instead of the top-bar box.');
  await fakeGoogle(page, { name: 'Oscar' });
  await page.goto('/standings');
  await expect(account(page)).toHaveText('Login');
  await expect(account(page)).toHaveCSS('text-transform', 'uppercase');
  await account(page).click();
  const box = page.getByRole('dialog', { name: 'Log in' });
  await expect(box).toContainText('Google accounts only');
  await box.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(box).toBeHidden();
  await expect(account(page)).toHaveText('Oscar');
  await expect(page).toHaveURL(/\/standings$/);

  // Escape closes the box.
  await account(page).click();
  await expect(page.getByRole('dialog', { name: 'Your account' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Your account' })).toBeHidden();
});

test('a sign-in Google does not confirm shows an error and stays logged out', async ({ page }) => {
  await fakeGoogle(page);
  await page.route('**/api/auth', (route) => route.fulfill({ status: 401, json: { error: 'invalid_token' } }));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /couldn't confirm/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Log in');
});

test('phones log in from the menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Wider screens use the top-bar box.');
  await page.goto('/tracks');
  await (await mainNav(page)).getByRole('link', { name: 'Login' }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Ftracks$/);
});

test('?next= only goes to pages on this site', async ({ page }) => {
  await fakeGoogle(page);
  await page.goto('/login?next=//evil.example');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL(/\/pit-wall$/);
});

test.describe('Safari', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15' });

  test('signs in by going to Google and back instead of a pop-up', async ({ page }) => {
    await fakeGoogle(page);
    await page.goto('/login?next=%2Fstandings');
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    const setup = await page.evaluate(() => ({ mode: window.__gsi.ux_mode, uri: window.__gsi.login_uri, next: sessionStorage.getItem('pitbox.authNext') }));
    expect(setup).toEqual({ mode: 'redirect', uri: new URL('/api/auth', page.url()).href, next: '/standings' });
  });

  test('a redirect sign-in Google did not confirm comes back to log in with a message', async ({ page }) => {
    await fakeGoogle(page);
    await page.goto('/login?error=google&next=%2Fpit-wall');
    await expect(page.getByRole('alert').filter({ hasText: /couldn't confirm/ })).toBeVisible();
  });
});
