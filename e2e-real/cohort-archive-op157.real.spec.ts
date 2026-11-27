// e2e-real/cohort-archive-op157.real.spec.ts: OP157 (user 1b), Archive on the cohort Edit page
// used to archive at once, and archiving can't be undone. Now it asks first and says so.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

test('OP157-02 cohort Edit page Archive asks first, says it cannot be undone, and Cancel keeps it active', async ({ page }) => {
  const A = fx.users.admin;
  const admin = await signedInClient(A.email, A.password);
  const created = await admin.post('/api/v1/cohorts', { data: { name: `OP157 archive ${Date.now()}` } });
  expect(created.ok()).toBe(true);
  const cohortId = (await created.json()).id as string;

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/cohorts/${cohortId}/edit`));

  await page.getByRole('button', { name: 'Archive' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Archive cohort?' });
  await expect(dialog).toContainText("Archiving can't be undone");
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/cohorts/${cohortId}/edit`));

  const res = await admin.get(`/api/v1/cohorts/${cohortId}`);
  expect((await res.json()).status).toBe('active');
  await admin.dispose();
});
