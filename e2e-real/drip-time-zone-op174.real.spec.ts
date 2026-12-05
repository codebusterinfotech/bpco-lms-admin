// e2e-real/drip-time-zone-op174.real.spec.ts: OP174, OP173, OP172 (DEC-218 Q6, Q7). The workspace time zone
// in General settings; the builder names it under a fixed date and saves the calendar day itself,
// whatever zone the admin's browser is in; the "Sequential by lesson" card says what really counts.
import { APIRequestContext, expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

async function signIn(page: Page): Promise<void> {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

const setZone = async (api: APIRequestContext, zone: string) =>
  expect((await api.patch('/api/v1/admin/tenant-settings', { data: { time_zone: zone } })).ok()).toBe(true);

test('OP174 General settings: the admin picks the workspace time zone and it stays after a reload', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const before = (await (await api.get('/api/v1/admin/tenant-settings')).json()).time_zone as string;
  await setZone(api, 'Asia/Kolkata');
  try {
    await signIn(page);
    await page.goto(adminUrl('/settings'));
    const section = page.getByTestId('time-zone');
    await expect(section).toContainText('open at 12:00 AM in this time zone for every learner, wherever they are');
    await expect(section).toContainText('dates already set keep the same day and open at 12:00 AM in the new time zone');
    const select = page.getByRole('combobox', { name: 'Time zone' });
    await expect(select).toContainText('Asia/Kolkata (UTC+05:30)');

    await select.click();
    await page.getByPlaceholder('Search, e.g. Kolkata').fill('New_York');
    const saved = page.waitForResponse((r) => r.url().includes('/admin/tenant-settings') && r.request().method() === 'PATCH');
    await page.getByRole('option', { name: /^America\/New_York \(UTC-0[45]:00\)$/ }).click();
    const res = await saved;
    expect(res.ok()).toBe(true);
    expect(res.request().postDataJSON()).toEqual({ time_zone: 'America/New_York' });
    await expect(page.getByText('Time zone saved')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Time zone' })).toContainText('America/New_York');
  } finally {
    await setZone(api, before);
  }
});

test.describe('OP174 builder in a browser on New York time, workspace on India time', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('the fixed date names the workspace zone and keeps the same day after a reload', async ({ page }) => {
    const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const before = (await (await api.get('/api/v1/admin/tenant-settings')).json()).time_zone as string;
    await setZone(api, 'Asia/Kolkata');
    try {
      const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP174 fixed ${Date.now()}`, short_description: 'OP174' } })).json();
      const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Week 2' } })).json();
      expect((await api.patch(`/api/v1/admin/courses/${course.id}`, {
        data: { drip_mode: 'scheduled', schedule_granularity: 'module', schedule_date_mode: 'absolute' },
      })).ok()).toBe(true);

      await signIn(page);
      await page.goto(adminUrl(`/courses/${course.id}`));
      await page.getByText('1. Week 2').first().click();
      await expect(page.getByTestId('unlock-zone')).toHaveText('Opens at 12:00 AM, Asia/Kolkata time (workspace time zone)');

      const date = page.getByTestId('unlock-date');
      const saved = page.waitForResponse((r) => r.url().includes(`/admin/modules/${mod.id}`) && r.request().method() === 'PATCH');
      await date.fill('2099-11-29');
      await date.blur();
      const res = await saved;
      expect(res.ok()).toBe(true);
      expect(res.request().postDataJSON()).toEqual({ unlock_date: '2099-11-29' });

      await page.reload();
      await page.getByText('1. Week 2').first().click();
      await expect(page.getByTestId('unlock-date')).toHaveValue('2099-11-29');
      const tree = await (await api.get(`/api/v1/admin/courses/${course.id}/tree`)).json();
      expect(tree.modules.find((m: { id: string }) => m.id === mod.id).unlock_date).toBe('2099-11-29');
    } finally {
      await setZone(api, before);
    }
  });
});

test('OP172 the "Sequential by lesson" card says the required lessons before it count', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP172 card ${Date.now()}`, short_description: 'OP172' } })).json();
  await signIn(page);
  await page.goto(adminUrl(`/courses/${course.id}?tab=settings`));
  await expect(page.locator('.radio-card', { hasText: 'Sequential — by lesson' }))
    .toContainText('Each lesson opens when the required lessons before it are completed.');
});
