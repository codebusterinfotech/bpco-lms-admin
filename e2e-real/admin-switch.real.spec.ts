// e2e-real/admin-switch.real.spec.ts: sidebar switch, Reports Hub icon, signed-in skip of the sign-in page (user 2026-10-30).
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

test.beforeEach(async ({ page }) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
});

test('the sidebar has "Switch to learner", pointing at the learner app', async ({ page }) => {
  const link = page.getByTestId('switch-to-learner');
  await expect(link).toHaveText(/Switch to learner/);
  expect(await link.getAttribute('href')).toMatch(/^(\/|http:\/\/[^/]+:4201\/)$/);
});

test('Reports Hub has an icon, like the other items', async ({ page }) => {
  const icon = page.locator('.nav-item', { hasText: 'Reports Hub' }).locator('svg.nav-icon');
  await expect(icon.locator('line')).toHaveCount(3);
});

test('a signed-in admin typing the sign-in address goes straight to the app', async ({ page }) => {
  await page.goto(adminUrl('/login'));
  await expect(page).toHaveURL(adminUrl('/'));
  await expect(page.getByTestId('switch-to-learner')).toBeVisible();
});

test('log out still reaches the sign-in form', async ({ page }) => {
  await page.locator('.topbar-user__toggle').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(adminUrl('/login'));
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});
