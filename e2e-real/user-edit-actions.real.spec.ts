// e2e-real/user-edit-actions.real.spec.ts: LF18, Edit user shows only actions that really work.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient } from './fixtures';

test('Edit user has no dead "View as learner" button; Deactivate and the learner tabs remain', async ({ page }) => {
  const A = fx.users.admin;
  const admin = await signedInClient(A.email, A.password);
  const plainId = await memberId(admin, fx.users.plain.email);
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/users/${plainId}/edit`));

  const actions = page.locator('.page-header__actions');
  await expect(actions.getByRole('button', { name: 'Deactivate' })).toBeVisible();
  await expect(page.getByRole('button', { name: /view as learner/i })).toHaveCount(0);
  // What the learner has is still on this page, in the tabs.
  await expect(page.getByText('Enrolments', { exact: false }).first()).toBeVisible();
});

// OP157: Deactivate on the Edit page used to deactivate at once, with no question.
test('OP157-01 Edit user Deactivate asks first, says what it does, and Cancel keeps the person active', async ({ page }) => {
  const A = fx.users.admin;
  const admin = await signedInClient(A.email, A.password);
  const plainId = await memberId(admin, fx.users.plain.email);

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/users/${plainId}/edit`));

  await page.locator('.page-header__actions').getByRole('button', { name: 'Deactivate' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Deactivate user?' });
  await expect(dialog).toContainText('taken out of every cohort');
  await expect(dialog).toContainText('Reactivating does not put these back');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/users/${plainId}/edit`));

  const res = await admin.get(`/api/v1/users/${plainId}`);
  expect((await res.json()).status).toBe('active');
  await admin.dispose();
});
