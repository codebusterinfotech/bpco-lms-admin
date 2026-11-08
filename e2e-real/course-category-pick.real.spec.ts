// e2e-real/course-category-pick.real.spec.ts: OP83 (user 2026-11-09). The Category picker in the
// New course dialog sat inside a <form> with [ngModel] but no name, so Angular threw NG01352 each time
// the dialog opened and a mouse click on a category often did nothing (keyboard still worked).
// Guard: a mouse click picks the category every time, "Create & open builder" turns on, and the
// browser logs no NG01352.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

test('OP83 New course: a mouse click picks the category every time', async ({ page }) => {
  const run = Date.now().toString(36);
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const made = await api.post('/api/v1/admin/categories', { data: { name: `OP83 cat ${run}` } });
  expect(made.ok()).toBe(true);

  const ngErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && m.text().includes('NG01352')) ngErrors.push(m.text());
  });

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
  await page.goto(adminUrl('/courses'));

  // Three fresh dialogs: the fault came and went, so one try is not enough.
  for (let i = 1; i <= 3; i++) {
    await page.getByRole('button', { name: 'New course' }).click();
    const dialog = page.locator('.modal');
    await dialog.getByPlaceholder('e.g. Workplace Safety Fundamentals').fill(`OP83 course ${run} ${i}`);
    await dialog.getByPlaceholder('One or two sentences describing what this course covers.').fill('Short');
    const create = dialog.getByRole('button', { name: /Create/ });
    await expect(create).toBeDisabled();

    const picker = dialog.locator('p-select');
    await picker.click();
    await page.locator('.p-select-option', { hasText: `OP83 cat ${run}` }).click();
    await expect(picker, `try ${i}: the clicked category is shown`).toContainText(`OP83 cat ${run}`, { timeout: 3_000 });
    await expect(picker).not.toHaveClass(/p-select-open/);
    await expect(create).toBeEnabled();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  }

  expect(ngErrors, 'no NG01352 (ngModel inside a form without a name)').toEqual([]);
});
