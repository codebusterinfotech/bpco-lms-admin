// e2e-real/switch-workspace.real.spec.ts — "Switch workspace" in the admin user menu (BP-2.3, Q2 a).
// The item opens the shared /switch-workspace page (served by the learner app on
// the same host; the learner suite covers the page and the jump itself).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const signIn = async (page: Page, email: string, password: string) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

test('an admin in two workspaces gets "Switch workspace", which opens the shared page', async ({ page }) => {
  await signIn(page, fx.users.multiAdmin.email, fx.users.multiAdmin.password);
  await page.locator('.topbar-user__toggle').click();
  const item = page.getByTestId('menu-switch-workspace');
  await expect(item).toBeVisible();
  await item.click();
  await expect(page).toHaveURL(/\/switch-workspace$/);
});

test('an admin in one workspace does not see it', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.locator('.topbar-user__toggle').click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
  await expect(page.getByTestId('menu-switch-workspace')).toHaveCount(0);
});
