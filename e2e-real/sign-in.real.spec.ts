// e2e-real/sign-in.real.spec.ts — admin sign-in against the real API.
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

test('an admin without two-factor signs in and lands on the dashboard', async ({ page }) => {
  const U = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(U.email);
  await page.locator('#password').fill(U.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
  await expect(page.locator('h1.hd-title')).toHaveText(/^Good (morning|afternoon|evening), /); // LF49 dashboard header (OP106)
});

test('a wrong password shows a message and stays on sign-in', async ({ page }) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill('Wrong@12345');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(adminUrl('/login'));
});

// BP-2.4 (Q1 a): Google on the admin sign-in page, through app.
test('"Continue with Google" starts on app. and comes back to this workspace\'s admin app', async ({ page }) => {
  await page.goto(adminUrl('/login'));
  const href = await page.getByTestId('google-signin').getAttribute('href');
  const url = new URL(href!);
  expect(url.hostname).toBe('app.localtest.me');
  expect(url.pathname).toBe('/api/v1/auth/google/initiate');
  expect(url.searchParams.get('from')).toBe(fx.tenant);
  expect(url.searchParams.get('to')).toBe('admin');
});

test('a Google problem sent back as ?error= is explained', async ({ page }) => {
  await page.goto(adminUrl('/login?error=AUTH_GOOGLE_EMAIL_NOT_FOUND'));
  await expect(page.getByRole('alert')).toContainText('No ElevityHub account for this Google email');
});
