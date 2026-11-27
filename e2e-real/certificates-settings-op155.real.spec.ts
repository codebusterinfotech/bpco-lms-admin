// e2e-real/certificates-settings-op155.real.spec.ts: OP155. Settings › Certificates offers only what the
// API does: once there is a default signatory there is no "None" choice (it was never saved), and the
// default signatory has no Archive (the API refuses it); another signatory still has it.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

test('OP155-01 default signatory: no "None" choice and no Archive on the default; another signatory can be archived', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const stamp = Date.now();
  const add = async (full_name: string) => {
    const r = await api.post('/api/v1/admin/certificate-signatories', { data: { full_name, designation: 'Director' } });
    if (!r.ok()) throw new Error(`${r.status()} ${await r.text()}`);
    return (await r.json()) as { id: string };
  };
  const def = await add(`OP155 Default ${stamp}`);
  const other = await add(`OP155 Other ${stamp}`);
  const made = await api.patch('/api/v1/admin/certificate-templates', { data: { default_signatory_id: def.id } });
  expect(made.ok()).toBe(true);
  await api.dispose();

  await signIn(page);
  await page.goto(adminUrl('/settings/certificates'));
  const select = page.locator('#cs-signatory');
  await expect(select).toHaveValue(def.id);
  await expect(select.locator('option', { hasText: 'None' })).toHaveCount(0);
  await expect(select.locator('option[value=""]')).toHaveCount(0);
  await expect(page.getByText('To archive the default, make another signatory the default first.')).toBeVisible();

  const card = (name: string) => page.locator('.sig-card', { has: page.locator('.sig-name', { hasText: name }) });
  await card(`OP155 Default ${stamp}`).getByRole('button', { name: /^Options for / }).click();
  const defMenu = card(`OP155 Default ${stamp}`).locator('.row-menu');
  await expect(defMenu.getByRole('button', { name: 'Edit' })).toBeVisible();
  await expect(defMenu.getByRole('button', { name: 'Archive' })).toHaveCount(0);
  await page.keyboard.press('Escape'); // close this menu (its backdrop covers the page)
  await expect(defMenu).toHaveCount(0);

  await card(`OP155 Other ${stamp}`).getByRole('button', { name: /^Options for / }).click();
  await expect(card(`OP155 Other ${stamp}`).locator('.row-menu').getByRole('button', { name: 'Archive' })).toBeVisible();
  expect(other.id).toBeTruthy();
});
