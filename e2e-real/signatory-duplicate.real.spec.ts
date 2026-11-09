// e2e-real/signatory-duplicate.real.spec.ts — LF30: the same signatory cannot be added
// twice. Real sign-in, real page and real API: adding a name + designation that an active
// signatory already has shows one "Save failed" message with the reason, and the window
// stays open. The matching rules are covered by elevity-hub-api signatory-duplicate.e2e-spec.ts.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;
const DUP_MESSAGE = 'A signatory with this name and designation already exists. Edit that one instead.';

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

test.describe('Signatory duplicates (LF30)', () => {
  test('adding a signatory that already exists shows one message with the reason, and the window stays open', async ({ page }) => {
    const name = `Dup Check ${Date.now()}`;
    const api = await signedInClient(A.email, A.password);
    const created = await api.post('/api/v1/admin/certificate-signatories', { data: { full_name: name, designation: 'Director' } });
    expect(created.ok()).toBe(true);
    const { id } = await created.json();

    try {
      await signIn(page);
      await page.goto(adminUrl('/settings/certificates'));
      await page.getByRole('button', { name: 'Add signatory' }).first().click();
      await expect(page.getByText('Each signatory needs a different name and designation.')).toBeVisible();
      await page.getByPlaceholder('e.g. Ananya Rao').fill(`  ${name.toUpperCase()} `);
      await page.getByPlaceholder('e.g. Chief Learning Officer').fill('director');
      await page.locator('.modal__footer').getByRole('button', { name: 'Add signatory' }).click();

      await expect(page.getByText('Save failed')).toBeVisible();
      await expect(page.getByText(DUP_MESSAGE)).toHaveCount(1);
      await expect(page.getByText('Conflict', { exact: true })).toHaveCount(0); // no second (global) toast
      await expect(page.locator('.modal__footer').getByRole('button', { name: 'Add signatory' })).toBeVisible();
    } finally {
      await api.delete(`/api/v1/admin/certificate-signatories/${id}`);
      await api.dispose();
    }
  });
});
