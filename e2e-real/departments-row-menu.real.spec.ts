// e2e-real/departments-row-menu.real.spec.ts: LF56. The ⋮ menu on the Departments list is
// visible and usable on every row, also the last one (the list card used to cut it off), and it
// closes on a click elsewhere and on Escape, like the Courses list menu.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;
/** True when the menu itself is what the user sees at its centre (not hidden under the page). */
const menuOnTop = (page: Page) =>
  page.evaluate(() => {
    const m = document.querySelector('.action-menu');
    if (!m) return false;
    const r = m.getBoundingClientRect();
    const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!el && m.contains(el);
  });

test('LF56 the last row menu shows, Edit opens, and the menu closes on outside click and Escape', async ({ page }) => {
  const name = `LF56 dept ${Date.now()}`;
  const api = await signedInClient(A.email, A.password);
  expect((await api.post('/api/v1/departments', { data: { name } })).ok()).toBe(true);
  await api.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
  await page.goto(adminUrl('/departments'));
  await page.getByPlaceholder('Search').fill(name); // the only (so the last) row
  const row = page.locator('tbody tr', { hasText: name });
  await expect(row).toHaveCount(1);

  await row.getByRole('button', { name: 'Row actions' }).click();
  await expect(page.locator('.action-menu')).toBeVisible();
  expect(await menuOnTop(page)).toBe(true);

  await page.mouse.click(600, 120); // somewhere else on the page
  await expect(page.locator('.action-menu')).toHaveCount(0);

  await row.getByRole('button', { name: 'Row actions' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.action-menu')).toHaveCount(0);

  await row.getByRole('button', { name: 'Row actions' }).click();
  await page.locator('.action-menu').getByRole('button', { name: /Edit department/ }).click();
  await expect(page.locator('.modal')).toContainText('Edit department');
  await expect(page.locator('.action-menu')).toHaveCount(0);
});
