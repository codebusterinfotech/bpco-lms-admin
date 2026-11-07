// e2e-real/dashboard-top-courses.real.spec.ts: LF41, the dashboard "Top courses" table stays
// inside its card on laptop widths (it stuck out 65 px at 1280 wide). Long course names shorten
// with "…" (full name on hover). The summary answer is given rows with long names.
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const LONG = 'Data Privacy and DPDPA Fundamentals for Every Department, Complete Edition';

for (const width of [1280, 1366, 1440]) {
  test(`LF41 Top courses fits its card at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/admin/dashboard/summary', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.top_courses = [
        { course_id: '00000000-0000-0000-0000-000000000001', title: LONG, enrolment_count_this_month: 1234, completion_rate_this_month: 1 },
        { course_id: '00000000-0000-0000-0000-000000000002', title: 'SEC40 Test', enrolment_count_this_month: 12, completion_rate_this_month: 0.5 },
      ];
      await route.fulfill({ response: res, json: body });
    });

    const A = fx.users.admin;
    await page.goto(adminUrl('/login'));
    await page.getByLabel('Email address').fill(A.email);
    await page.locator('#password').fill(A.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(adminUrl('/'));

    const card = page.locator('.widget', { has: page.getByRole('heading', { name: 'Top courses' }) });
    const table = card.locator('.top-table');
    await expect(table).toBeVisible();
    const c = (await card.boundingBox())!;
    const t = (await table.boundingBox())!;
    expect(t.x + t.width, `table runs past its card at ${width}`).toBeLessThanOrEqual(c.x + c.width + 0.5);

    const name = table.locator('td.tt').first();
    await expect(name).toHaveAttribute('title', LONG);
    expect(await name.evaluate((e) => e.scrollWidth > e.clientWidth), 'long name is not shortened with "…"').toBe(true);
    // The numbers stay fully visible.
    await expect(table.locator('td.num.strong').first()).toHaveText('1234');
    expect(await table.locator('td.num.strong').first().evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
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

  const card = page.locator('.kpi', { hasText: 'Active courses' });
  const tip = card.getByRole('button', { name: 'Help: Active courses' });
  await expect(tip).toBeVisible();
  await tip.hover();
  await expect(card.getByRole('tooltip')).toHaveText('Published courses that are not archived or deleted.');
});
