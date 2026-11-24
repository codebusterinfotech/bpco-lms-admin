// e2e-real/dashboard-top-courses.real.spec.ts: LF41, the dashboard course list ("Busiest courses"
// since LF49) stays inside its card on laptop widths (the old table stuck out 65 px at 1280 wide).
// Long course names shorten with "…" (full name on hover). The summary answer is given long names.
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const LONG = 'Data Privacy and DPDPA Fundamentals for Every Department, Complete Edition';

for (const width of [1280, 1366, 1440]) {
  test(`LF41 Busiest courses fits its card at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/admin/dashboard/summary', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.top_courses = [
        { course_id: '00000000-0000-0000-0000-000000000001', title: LONG, enrolment_count_this_month: 1234, completion_rate_this_month: 1, done: 1000, in_progress: 200, not_started: 30, overdue: 4 },
        { course_id: '00000000-0000-0000-0000-000000000002', title: 'SEC40 Test', enrolment_count_this_month: 12, completion_rate_this_month: 0.5, done: 6, in_progress: 6, not_started: 0, overdue: 0 },
      ];
      await route.fulfill({ response: res, json: body });
    });

    const A = fx.users.admin;
    await page.goto(adminUrl('/login'));
    await page.getByLabel('Email address').fill(A.email);
    await page.locator('#password').fill(A.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(adminUrl('/'));

    const card = page.getByTestId('busiest');
    const list = card.locator('.bc');
    await expect(list).toBeVisible();
    const c = (await card.boundingBox())!;
    const t = (await list.boundingBox())!;
    expect(t.x + t.width, `list runs past its card at ${width}`).toBeLessThanOrEqual(c.x + c.width + 0.5);

    const name = list.locator('.bc-name').first();
    await expect(name).toHaveAttribute('title', LONG);
    expect(await name.evaluate((e) => e.scrollWidth > e.clientWidth), 'long name is not shortened with "…"').toBe(true);
    // The numbers stay fully visible.
    await expect(list.locator('.bc-n').first()).toHaveText('1234');
    expect(await list.locator('.bc-n').first().evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await expect(list.locator('.od').first()).toHaveText('4 overdue');
  });
}

// LF42 (user 2026-11-08): the "Active courses" card says what it counts, since deleted and
// archived courses are left out of it.
test('LF42 Active courses card explains what it counts', async ({ page }) => {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  // OP111 (user 2026-11-25): no "?" on the tile any more; the (i) panel explains Active courses.
  const card = page.locator('.tile', { hasText: 'Active courses' });
  await expect(card).toBeVisible();
  await expect(card.getByRole('button', { name: /^Help:/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'How these numbers work' }).click();
  const kpis = page.getByTestId('help-panel').locator('[data-help="kpis"]');
  await expect(kpis).toContainText('Active courses');
  await expect(kpis).toContainText('Published and live. Drafts and archived courses sit this one out.');
});
