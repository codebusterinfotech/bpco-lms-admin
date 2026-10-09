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
  await expect(page.locator('h1.dash-title')).toHaveText('Dashboard');
});

test('a wrong password shows a message and stays on sign-in', async ({ page }) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill('Wrong@12345');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(adminUrl('/login'));
});
