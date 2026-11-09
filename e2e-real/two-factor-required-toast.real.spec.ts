// e2e-real/two-factor-required-toast.real.spec.ts: LF68. When the workspace requires two-factor
// for admins and this admin has not set it up, every page sends them to Settings > Security.
// They must be told why: one toast naming the page they tried, and a banner that says the other
// pages open once two-factor is set up. The rule itself is faked here (the "me" answer and the
// API's 403), so the shared test workspace is never locked.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const A = fx.users.admin;
const SETUP_REQUIRED = { statusCode: 403, code: 'AUTH_2FA_SETUP_REQUIRED', message: 'Two-factor authentication is required for admins.' };

const requireTwoFactor = async (page: Page) => {
  await page.route('**/api/v1/me', async (r) => {
    const res = await r.fetch();
    const body = await res.json();
    await r.fulfill({ response: res, json: { ...body, twoFactorSetupRequired: true } });
  });
  await page.route('**/api/v1/users?**', (r) => r.fulfill({ status: 403, json: SETUP_REQUIRED }));
};
const toastFor = (page: Page, pageName: string) =>
  page.locator('.p-toast-message', { hasText: `Your workspace requires it for admins before you can open ${pageName}.` });

test('LF68 a blocked page says why: one toast naming the page, and a clearer banner', async ({ page }) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await requireTwoFactor(page);

  // Opening a page directly (the app loads, the guard sends the admin to Security).
  await page.goto(adminUrl('/settings/certificates'));
  await expect(page).toHaveURL(adminUrl('/settings/security'));
  await expect(toastFor(page, 'Certificates')).toHaveCount(1);
  await expect(page.getByRole('alert').filter({ hasText: 'requires two-factor' })).toHaveText(
    'Your workspace requires two-factor authentication for admins. Other pages open once you set it up below.',
  );

  // A sidebar click (the page's data call is refused by the API).
  await page.locator('.p-toast-close-button').first().click();
  await page.locator('a.nav-item', { hasText: 'Users' }).click();
  await expect(page).toHaveURL(adminUrl('/settings/security'));
  await expect(toastFor(page, 'Users')).toHaveCount(1);
  await expect(page.locator('.p-toast-message', { hasText: 'Set up two-factor first' })).toHaveCount(1);
});
