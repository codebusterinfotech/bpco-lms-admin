// e2e-real/course-category-required.real.spec.ts: LF82 (user 2026-11-22, A). Category is mandatory for
// every course. Course settings used to offer "No category", which left the publish drawer showing a red
// "Category set" row that was not counted. Now Settings marks Category as required, has no "No category"
// choice, and a change is still saved.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('LF82 Course settings: category is required and cannot be cleared', async ({ page }) => {
  const run = Date.now().toString(36);
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const other = await (await api.post('/api/v1/admin/categories', { data: { name: `LF82 other ${run}` } })).json();
  const course = await (
    await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF82 ${run}`, short_description: 'Short' } })
  ).json();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.locator('.tab', { hasText: 'Settings' }).click();
  const field = page.locator('.field').filter({ has: page.locator('.field__label', { hasText: /^Category/ }) });
  await expect(field.locator('.field__label .req')).toHaveText('*');
  await expect(field).toContainText('Required to publish.');

  await field.locator('p-select').click();
  await expect(page.locator('.p-select-option', { hasText: `LF82 other ${run}` })).toBeVisible();
  await expect(page.locator('.p-select-option', { hasText: 'No category' })).toHaveCount(0);
  await page.locator('.p-select-option', { hasText: `LF82 other ${run}` }).click();
  await expect(field.locator('p-select')).toContainText(`LF82 other ${run}`);

  await expect.poll(async () => (await (await api.get(`/api/v1/admin/courses/${course.id}`)).json()).category?.id).toBe(other.id);
  await api.dispose();
});
