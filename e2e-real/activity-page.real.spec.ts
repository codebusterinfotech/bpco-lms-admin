// e2e-real/activity-page.real.spec.ts: SW59, the "Activity" page looks like the rest of the admin app.
// It uses the dashboard's style sheet; the redesign of the dashboard (LF49) had taken its classes away.
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

test('ACT-01 SW59 Activity from the dashboard: styled filters and rows, the chosen filter stands out, nothing cut off at 1366 px', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1366, height: 900 });
  // The real summary with made-up events, so this test does not need what other tests leave behind.
  const types = ['enrolment_created', 'enrolment_created', 'enrolment_created', 'course_completed', 'certificate_issued', 'quiz_passed', 'quiz_failed'];
  await page.route('**/api/v1/admin/dashboard/summary*', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.activity_feed = types.map((type, i) => ({ id: `${type}-${i}`, type, actor_display_name: `Learner ${i + 1}`, subject_title: 'Fire safety', reference_id: type === 'certificate_issued' ? 'ELV-0001' : null, occurred_at: new Date(Date.now() - (i + 1) * 3_600_000).toISOString() }));
    await route.fulfill({ response, json });
  });
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: /See all activity/ }).click();
  await expect(page).toHaveURL(adminUrl('/activity'));

  const rows = page.locator('.feed-row');
  await expect(rows.first()).toBeVisible();
  await expect(rows).toHaveCount(types.length);
  const filters = page.getByRole('group', { name: 'Show' }).getByRole('button');
  const all = filters.filter({ hasText: /^\s*All/ });
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  const look = (i: number) => filters.nth(i).evaluate((b) => { const s = getComputedStyle(b); return { radius: parseFloat(s.borderRadius), back: s.backgroundColor }; });
  expect((await look(0)).radius).toBeGreaterThan(8);
  expect((await look(0)).back).not.toBe((await look(1)).back);
  const [one, two] = [await filters.nth(0).boundingBox(), await filters.nth(1).boundingBox()];
  expect(two!.x - (one!.x + one!.width)).toBeGreaterThanOrEqual(6);

  // The time stands apart at the end of the row, as on the dashboard.
  const [text, time] = [await rows.first().locator('.ft').boundingBox(), await rows.first().locator('.tm').boundingBox()];
  expect(time!.x).toBeGreaterThanOrEqual(text!.x + text!.width);

  let sum = 0;
  for (let i = 1; i < (await filters.count()); i++) {
    await filters.nth(i).click();
    await expect(filters.nth(i)).toHaveAttribute('aria-pressed', 'true');
    const shown = Number((await filters.nth(i).innerText()).match(/\d+$/)![0]);
    await expect(rows).toHaveCount(shown);
    sum += shown;
  }
  expect(sum).toBe(types.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
