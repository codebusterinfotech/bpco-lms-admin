// e2e-real/rate-limit.real.spec.ts — "Too many attempts" shows on admin pages (BP-1.6, DEC-25).
// The API's 429 is simulated per request (the test API runs with limits off so
// the other suites can sign in freely); the API side is covered by its own e2e.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const MESSAGE = 'Too many attempts, try again in 12 minutes.';

const tooMany = (page: Page, urlGlob: string) =>
  page.route(urlGlob, (route) =>
    route.fulfill({
      status: 429,
      contentType: 'application/json',
      headers: { 'Retry-After': '700' },
      body: JSON.stringify({ statusCode: 429, code: 'AUTH_RATE_LIMITED', message: MESSAGE, details: { retryAfterSec: 700 } }),
    }),
  );

test('admin sign-in shows how long to wait', async ({ page }) => {
  await tooMany(page, '**/api/v1/auth/login');
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText(MESSAGE)).toBeVisible();
  await expect(page).toHaveURL(adminUrl('/login'));
});

test('admin forgot password shows how long to wait instead of "sent"', async ({ page }) => {
  await tooMany(page, '**/api/v1/auth/forgot-password');
  await page.goto(adminUrl('/forgot-password'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('alert')).toHaveText(MESSAGE);
  await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
});
