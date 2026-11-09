// e2e-real/department-delete.real.spec.ts: LF69. "Delete department" in the ⋮ menu opens a
// window that says what happens, asks where the department's people go (another department or
// No department; Delete stays disabled until chosen), then deletes it with a toast. An empty
// department needs no choice. The API rules are in elevity-hub-api department-delete.e2e-spec.ts.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;
const HELP = "The department is removed from lists and pickers. Past enrolments keep its name, marked as deleted. This can't be undone.";

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};
const openDelete = async (page: Page, name: string) => {
  await page.goto(adminUrl('/departments'));
  await page.getByPlaceholder('Search').fill(name);
  const row = page.locator('tbody tr', { hasText: name });
  await row.getByRole('button', { name: 'Row actions' }).click();
  await page.locator('.action-menu').getByRole('button', { name: /Delete department/ }).click();
  return page.getByRole('dialog', { name: `Delete ${name}?` });
};

test.describe('Delete a department (LF69)', () => {
  test('with people: choose where they go, then delete', async ({ page }) => {
    const stamp = Date.now();
    const from = `LF69 From ${stamp}`;
    const to = `LF69 To ${stamp}`;
    const api = await signedInClient(A.email, A.password);
    const fromId = (await (await api.post('/api/v1/departments', { data: { name: from } })).json()).id;
    await api.post('/api/v1/departments', { data: { name: to } });
    const made = await api.post('/api/v1/users', { data: { email: `lf69.${stamp}@e2eco.test`, name: 'LF69 Person', roles: ['learner'], password: 'Lf69@12345', mustChangePassword: false, departmentId: fromId } });
    expect(made.ok()).toBe(true);
    await api.dispose();

    await signIn(page);
    const dialog = await openDelete(page, from);
    await expect(dialog).toContainText(HELP);
    await expect(dialog).toContainText('1 person is in this department. Move them to:');
    const confirm = dialog.getByRole('button', { name: 'Delete department' });
    await expect(confirm).toBeDisabled();
    await dialog.locator('.p-select').click();
    await page.getByRole('option', { name: to }).click();
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.locator('.p-toast-message', { hasText: `${from} deleted. 1 person moved to ${to}.` })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await page.getByPlaceholder('Search').fill(from);
    await expect(page.locator('tbody tr', { hasText: from })).toHaveCount(0);
  });

  test('empty: no choice needed', async ({ page }) => {
    const name = `LF69 Empty ${Date.now()}`;
    const api = await signedInClient(A.email, A.password);
    await api.post('/api/v1/departments', { data: { name } });
    await api.dispose();

    await signIn(page);
    const dialog = await openDelete(page, name);
    await expect(dialog.locator('.p-select')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Delete department' }).click();
    await expect(page.locator('.p-toast-message', { hasText: `${name} deleted.` })).toBeVisible();
  });
});
