// e2e-real/manager-reports.real.spec.ts: LF1, a manager-only user on the Overdue report (user 2026-11-05).
// The list of managers is open to admins only, so a manager-only user must not get a managers filter
// that can hold nothing but "All managers". An admin keeps the filter.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const MANAGER_PASSWORD = 'Manager@12345';

async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test('a manager-only user opens the Overdue report with their team scope and no managers filter', async ({ page }) => {
  const email = `lf1.mgr.${Date.now()}@e2eco.test`;
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const res = await api.post('/api/v1/users', {
    data: { email, name: 'LF1 Report Manager', roles: ['learner', 'manager'], password: MANAGER_PASSWORD, mustChangePassword: false },
  });
  expect(res.ok()).toBe(true);

  await signIn(page, email, MANAGER_PASSWORD);
  await page.goto(adminUrl('/reports/overdue-at-risk'));
  await expect(page.getByText('Showing your direct reports')).toBeVisible();
  await expect(page.locator('.filter-bar').getByText('All courses')).toBeVisible();
  await expect(page.locator('.filter-bar').getByText('All managers')).toHaveCount(0);
});

test('an admin still gets the managers filter on the Overdue report', async ({ page }) => {
  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/reports/overdue-at-risk'));
  await expect(page.locator('.filter-bar').getByText('All managers')).toBeVisible();
});
