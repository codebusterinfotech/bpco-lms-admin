// e2e-real/course-slug.real.spec.ts: LF43 (user 2026-11-08). The slug is shown and edited as a plain
// short name, never as a web address that does not open (".elevityhub.com/c/..."). New course has an
// editable Slug box filled from the title; a taken slug shows a clear error instead of being saved
// as "-2"; Course settings shows the slug without "/c/" and with a help tip.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const HELP = 'A short name for this course, made from the title. You can change it until you publish.';

test('LF43 New course and Settings show an editable slug, not a fake address', async ({ page }) => {
  const run = Date.now().toString(36);
  const A = fx.users.admin;

  // A category to pick, and a course that already holds the slug "lf43-taken-<run>".
  const api = await signedInClient(A.email, A.password);
  const cat = await (await api.post('/api/v1/admin/categories', { data: { name: `LF43 cat ${run}` } })).json();
  const pre = await api.post('/api/v1/admin/courses', {
    data: { title: `LF43 taken ${run}`, short_description: 'Short', category_id: cat.id },
  });
  expect(pre.ok()).toBe(true);

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await page.goto(adminUrl('/courses'));
  await page.getByRole('button', { name: 'New course' }).click();
  const dialog = page.locator('.modal');
  await dialog.getByPlaceholder('e.g. Workplace Safety Fundamentals').fill(`Sales Onboarding ${run}`);

  // Filled from the title; no web address anywhere in the dialog.
  const slug = dialog.getByLabel('Slug');
  await expect(slug).toHaveValue(`sales-onboarding-${run}`);
  await expect(dialog).not.toContainText('elevityhub.com/c/');
  await expect(dialog).toContainText(HELP);

  // Typed by the admin: cleaned on leaving the box, and no longer follows the title.
  await slug.fill(`LF43 Taken ${run}!`);
  await slug.blur();
  await expect(slug).toHaveValue(`lf43-taken-${run}`);
  await dialog.getByPlaceholder('e.g. Workplace Safety Fundamentals').fill(`Sales Start ${run}`);
  await expect(slug).toHaveValue(`lf43-taken-${run}`);

  await dialog.getByPlaceholder('One or two sentences describing what this course covers.').fill('Short');
  await dialog.locator('p-select').click();
  await page.locator('.p-select-option', { hasText: `LF43 cat ${run}` }).click();
  await expect(dialog.locator('p-select')).toContainText(`LF43 cat ${run}`);

  // Taken: a clear message, the dialog stays open.
  await dialog.getByRole('button', { name: /Create/ }).click();
  await expect(dialog).toContainText('That slug is already in use. Try another.');

  // Free: created with exactly that slug.
  await slug.fill(`lf43-own-${run}`);
  await expect(dialog).not.toContainText('That slug is already in use.');
  await dialog.getByRole('button', { name: /Create/ }).click();
  await expect(page).toHaveURL(/\/admin\/courses\/[0-9a-f-]{36}$/);

  await page.locator('.tab', { hasText: 'Settings' }).click();
  const display = page.locator('.slug-display');
  await expect(display.locator('input')).toHaveValue(`lf43-own-${run}`);
  await expect(display).not.toContainText('/c/');
  const tip = page.getByRole('button', { name: 'Help: Slug' });
  await tip.hover();
  await expect(page.getByRole('tooltip')).toHaveText(HELP);
});
