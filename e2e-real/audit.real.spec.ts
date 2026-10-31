// e2e-real/audit.real.spec.ts: LMS admin Audit log page on the real API (user 2026-10-29).
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

test('a change made by an admin shows on the Audit log, opens to its details, and the filters narrow it', async ({ page }) => {
  const name = `Audit dept ${Date.now()}`;
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  expect((await api.post('/api/v1/departments', { data: { name } })).ok()).toBe(true);

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await page.locator('.nav-item', { hasText: 'Audit log' }).click();
  await expect(page).toHaveURL(adminUrl('/audit'));

  await page.getByTestId('audit-search').fill(name);
  const row = page.locator('tr', { hasText: name }).first();
  await expect(row).toBeVisible();
  await row.getByTestId('audit-open').click();
  await expect(page.getByTestId('audit-panel')).toContainText('Full time');

  await page.getByTestId('audit-category').selectOption('quiz');
  await expect(page.getByTestId('audit-no-match')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByTestId('audit-total')).toBeVisible();
});
