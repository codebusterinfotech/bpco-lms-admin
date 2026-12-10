// e2e-real/team-roster-menu-op121.real.spec.ts — OP121: the Team roster row "⋯" menu sat
// inside the table's scroll box (same setup as OP120), so it could be cut off. The menu is
// now fixed at the button. Real sign-in and real page; the roster's one row is made up here,
// since the e2e admin has no direct reports.
// OP221: the roster is for managers, so the tests sign in as a throwaway admin + manager.
import { expect, Locator, Page, test } from '@playwright/test';
import { adminUrl, makeAdminManager } from './fixtures';

/** OP221: the roster needs the manager role, so each test signs in as its own admin + manager. */
const signIn = async (page: Page) => {
  const A = await makeAdminManager('op121');
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

const row = {
  user_id: '00000000-0000-4000-8000-000000000121', user_name: 'Op One Twentyone', learner_email: 'op121@e2eco.test',
  designation: 'Analyst', department_name: 'Ops', active_enrolments: 2, completed_courses: 1,
  overdue_enrolments: 0, avg_progress_percent: 40, last_activity_at: null,
};

const openRosterWithOneRow = async (page: Page) => {
  await signIn(page);
  await page.route((u) => u.pathname.startsWith('/api/v1/') && /\/admin\/my-team$/.test(u.pathname), async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [row], pagination: { page: 1, page_size: 25, total: 1, total_pages: 1 }, scope: 'direct' }) });
  });
  await page.goto(adminUrl('/my-team/roster'));
  await expect(page.getByText('Op One Twentyone')).toBeVisible();
};

/** Whole box inside the window, and the element on top at its centre is the item itself (not cut off or covered). */
const expectFullyShownAndOnTop = async (page: Page, item: Locator) => {
  const box = (await item.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  const onTop = await item.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  });
  expect(onTop).toBe(true);
};

test.describe('OP121 team roster row menu is not cut off', () => {
  test('one row: both menu items are shown in full and on top', async ({ page }) => {
    await openRosterWithOneRow(page);
    await page.getByRole('button', { name: 'Team member actions' }).click();
    const menu = page.locator('.row-menu');
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'View detail' }));
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'Enrol in course' }));
    expect(await page.locator('.table-scroll').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    await page.screenshot({ path: test.info().outputPath('op121-menu-open.png') });
  });

  test('short window: the menu opens upward, and a window resize closes it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openRosterWithOneRow(page);
    const btn = page.getByRole('button', { name: 'Team member actions' });
    const btnBox = (await btn.boundingBox())!;
    await page.setViewportSize({ width: 1280, height: Math.round(btnBox.y + btnBox.height + 60) });
    await btn.click();
    const menu = page.locator('.row-menu');
    const menuBox = (await menu.boundingBox())!;
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(btnBox.y + 1);
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'Enrol in course' }));
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(menu).toHaveCount(0);
  });
});
