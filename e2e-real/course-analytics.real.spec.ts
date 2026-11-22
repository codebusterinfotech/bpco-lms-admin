// e2e-real/course-analytics.real.spec.ts: LF16, the course Analytics tab shows real numbers only.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('the Analytics tab has a real trend with working range buttons, a real completion mix and a Refresh button', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF16 analytics ${Date.now()}`, short_description: 'LF16' } })).json();
  await api.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  const first = page.waitForResponse((r) => r.url().includes(`/courses/${course.id}/progress-analytics?range=30`));
  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.locator('.tab', { hasText: 'Analytics' }).click();
  expect((await first).ok()).toBe(true);

  // No placeholder or builder words are left for customers.
  const body = page.locator('.an-body');
  await expect(body).not.toContainText('Module 5');
  await expect(body).not.toContainText('M5');
  await expect(body).not.toContainText('Updated just now');
  await expect(body).not.toContainText('Engagement');

  // The trend is real: a new course has nothing yet, and each range button asks the API again.
  const trend = page.getByTestId('an-trend');
  await expect(trend.getByTestId('an-trend-empty')).toContainText('No enrolments or completions in this period.');
  const seven = page.waitForResponse((r) => r.url().includes(`/courses/${course.id}/progress-analytics?range=7`));
  await trend.getByRole('button', { name: '7 days' }).click();
  expect((await seven).ok()).toBe(true);
  await expect(trend.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
  const all = page.waitForResponse((r) => r.url().includes(`/courses/${course.id}/progress-analytics?range=all`));
  await trend.getByRole('button', { name: 'All time' }).click();
  expect((await all).ok()).toBe(true);

  // The completion mix comes from the course's real enrolments (none yet), with a status per row.
  const mix = page.getByTestId('an-mix');
  await expect(mix).toContainText('No one is enrolled yet.');
  await expect(mix.getByTestId('an-mix-completed')).toContainText('0 · 0%');
  await expect(mix.getByTestId('an-mix-not_started')).toContainText('Not started');
  await expect(mix.getByTestId('an-mix-ended')).toHaveCount(0);

  // Help for both cards, and a real refresh time with a button that reloads.
  await expect(trend.locator('app-help-tip')).toHaveCount(1);
  await expect(mix.locator('app-help-tip')).toHaveCount(1);
  await expect(page.getByTestId('an-updated')).toContainText(/Updated \d{1,2}:\d{2}/);
  const again = page.waitForResponse((r) => r.url().includes(`/courses/${course.id}/progress-analytics?range=all`));
  await page.getByTestId('an-refresh').click();
  expect((await again).ok()).toBe(true);
});
