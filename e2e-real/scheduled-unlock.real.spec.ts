// e2e-real/scheduled-unlock.real.spec.ts: LF4, the admin sets when a module opens in a scheduled course (DEC-105),
// and the drip help pop-up explains the modes without sitting on the page.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('an admin sets a module to unlock 7 days after enrolment, and reads how drip modes work', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF4 schedule ${Date.now()}`, short_description: 'LF4' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Week 2' } })).json();
  const set = await api.patch(`/api/v1/admin/courses/${course.id}`, {
    data: { drip_mode: 'scheduled', schedule_granularity: 'module', schedule_date_mode: 'relative_enrolment' },
  });
  expect(set.ok()).toBe(true);

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  // Content tab: pick the module, enter 7 days, leave the field: it is saved.
  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.getByText('1. Week 2').first().click();
  const days = page.getByTestId('unlock-days');
  await expect(days).toBeVisible();
  const saved = page.waitForResponse((r) => r.url().includes(`/admin/modules/${mod.id}`) && r.request().method() === 'PATCH');
  await days.fill('7');
  await days.blur();
  expect((await saved).ok()).toBe(true);
  const tree = await (await api.get(`/api/v1/admin/courses/${course.id}/tree`)).json();
  expect(tree.modules.find((m: { id: string }) => m.id === mod.id).unlock_offset_days).toBe(7);

  // Reopening the builder shows the saved value.
  await page.reload();
  await page.getByText('1. Week 2').first().click();
  await expect(page.getByTestId('unlock-days')).toHaveValue('7');

  // A wrong value is not sent.
  await days.fill('-3');
  await days.blur();
  await expect(page.getByText('Use a whole number from 0 to 3650.')).toBeVisible();

  // Settings: the help pop-up opens from its link and closes with Esc.
  await page.goto(adminUrl(`/courses/${course.id}?tab=settings`));
  // The saved schedule settings show in their dropdowns.
  await expect(page.locator('.sub-config')).toContainText('Per module');
  await expect(page.locator('.sub-config')).toContainText('Days after enrolment');
  await page.getByRole('button', { name: 'How drip modes work' }).click();
  const dialog = page.getByRole('dialog', { name: 'How drip modes work' });
  await expect(dialog).toContainText('Example');
  await expect(dialog).toContainText('Scheduled + sequential');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
