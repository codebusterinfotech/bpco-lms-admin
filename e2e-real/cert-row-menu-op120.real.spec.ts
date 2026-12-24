// e2e-real/cert-row-menu-op120.real.spec.ts — OP120: on the Certificate issuance report the
// row "⋯" menu opened inside the table's scroll box and was cut off (with one row, Re-issue
// and Revoke could only be reached by scrolling inside the table). The menu is now fixed at
// the button. Real sign-in and real page; the report's one row is made up here, since the
// e2e data has no certificates (same as error-real-reason.real.spec.ts).
import { expect, Locator, Page, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const A = fx.users.admin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

const row = {
  id: '00000000-0000-4000-8000-000000000120', certificate_id_text: 'ELV-OP120-0001',
  learner: { id: '00000000-0000-4000-8000-000000000121', full_name: 'Op One Twenty', email: 'op120@e2eco.test', avatar_url: null },
  department_name: null, course: { id: '00000000-0000-4000-8000-000000000122', title: 'OP120 course' },
  // Relative to today (OP273): a fixed date made the "Issued" text grow ("1 month ago" to
  // "2 months ago"), which pushed the "⋯" button half out of the table on CI's fonts.
  issued_at: new Date(Date.now() - 3 * 86_400_000).toISOString(), expires_at: null, expires_soon: false, status: 'active',
  signatory_name: null, reissue_count: 0, verification_url: 'https://example.test/v', download_available: false,
};

const openReportWithOneRow = async (page: Page) => {
  await signIn(page);
  await page.route((u) => u.pathname.startsWith('/api/v1/') && /\/reports\/certificate-issuance$/.test(u.pathname), async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [row], total: 1, page: 1, page_size: 25, scope: 'all' }) });
  });
  await page.goto(adminUrl('/reports/certificate-issuance'));
  await expect(page.getByText('ELV-OP120-0001')).toBeVisible();
};

/**
 * Like a person (OP273): scroll the table to the "⋯" first, then click. If the button is
 * half outside the table, Playwright's click would scroll the table itself, and a sideways
 * scroll closes the menu by design (the "narrow window" test below), so it never opens.
 */
const scrollToActions = async (page: Page) => {
  await page.locator('.table-scroll').evaluate((el) => { el.scrollLeft = el.scrollWidth; });
  await page.waitForTimeout(100);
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

test.describe('OP120 certificate report row menu is not cut off', () => {
  test('one row: Re-issue and Revoke are shown in full and open their pop-ups', async ({ page }) => {
    await openReportWithOneRow(page);
    await scrollToActions(page);
    await page.getByRole('button', { name: 'Certificate actions' }).click();
    const menu = page.locator('.row-menu');
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'Re-issue' }));
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'Revoke' }));
    // The table box itself does not scroll to show the menu any more.
    expect(await page.locator('.table-scroll').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    await menu.getByRole('button', { name: 'Re-issue' }).click();
    await expect(page.getByText('Re-issue certificate').first()).toBeVisible();
  });

  test('short window: the menu opens upward, and a window resize closes it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openReportWithOneRow(page);
    await scrollToActions(page);
    const btn = page.getByRole('button', { name: 'Certificate actions' });
    const btnBox = (await btn.boundingBox())!;
    // Leave less than the menu's room below the button.
    await page.setViewportSize({ width: 1280, height: Math.round(btnBox.y + btnBox.height + 120) });
    await btn.click();
    const menu = page.locator('.row-menu');
    const menuBox = (await menu.boundingBox())!;
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(btnBox.y + 1);
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'Revoke' }));
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(menu).toHaveCount(0);
  });

  test('narrow window: scrolling the table sideways closes the menu (a fixed menu would not move with it)', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 720 });
    await openReportWithOneRow(page);
    const scroller = page.locator('.table-scroll');
    expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    // Like a person: scroll the table to the "⋯" first, then click it (a scroll still
    // running at click time would close the menu again, by design).
    await scroller.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await page.waitForTimeout(100);
    await page.getByRole('button', { name: 'Certificate actions' }).click();
    const menu = page.locator('.row-menu');
    await expectFullyShownAndOnTop(page, menu.getByRole('button', { name: 'Re-issue' }));
    await scroller.evaluate((el) => { el.scrollLeft = 0; });
    await expect(menu).toHaveCount(0);
  });
});
