// e2e-real/notification-settings.real.spec.ts: LF15, the workspace admin switches notice types on or off.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

test('an admin opens Notifications from Settings, switches a type off and on, and cannot switch off a mandatory one', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const state = async (key: string) =>
    ((await (await api.get('/api/v1/admin/notification-settings')).json()).items as { event_key: string; in_app_enabled: boolean }[])
      .find((i) => i.event_key === key)?.in_app_enabled;

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  await page.locator('nav, aside').first().getByText('Notifications', { exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/notifications-settings'));
  const row = page.getByTestId('notif-row-course_completed');
  await expect(row).toContainText('Course completed');
  await expect(row).toContainText('A learner is told when they finish a course.');

  const saved = page.waitForResponse((r) => r.url().includes('/admin/notification-settings/course_completed') && r.request().method() === 'PATCH');
  await row.getByRole('switch').click();
  expect((await saved).ok()).toBe(true);
  expect(await state('course_completed')).toBe(false);
  await row.getByRole('switch').click();
  await expect.poll(() => state('course_completed')).toBe(true);

  const cert = page.getByTestId('notif-row-certificate_issued');
  await expect(cert.getByRole('switch')).toBeDisabled();
  await expect(cert).toContainText('Always on');
});
