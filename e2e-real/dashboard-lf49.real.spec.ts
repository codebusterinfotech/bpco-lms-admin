// e2e-real/dashboard-lf49.real.spec.ts: LF49, the redesigned dashboard on the real API.
// A4: the seeded workspace shows every section with real numbers and no part failing.
// A2: the second workspace (no courses yet) shows Get started and empty sections that say
// what to do. Read only: nothing is clicked that changes the seeded data ("Hide this" is
// covered by the API e2e and the component test).
import { Page, expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const signIn = async (page: Page, who: { email: string; password: string }, tenant = fx.tenant) => {
  await page.goto(adminUrl('/login', tenant));
  await page.getByLabel('Email address').fill(who.email);
  await page.locator('#password').fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/', tenant));
};

test('LF49 A4 running workspace: every section loads, six tiles, no Refresh button', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, fx.users.admin);

  await expect(page.getByTestId('header-line')).toBeVisible();
  await expect(page.getByText(/^Updated /)).toHaveCount(0); // removed from the header (user 2026-11-14)
  for (const id of ['waiting', 'key-numbers', 'trend', 'busiest', 'departments', 'new-joiners', 'due-ahead', 'activity', 'quick-links']) {
    await expect(page.getByTestId(id), id).toBeVisible();
  }
  await expect(page.getByText('Could not load this part.')).toHaveCount(0);
  await expect(page.locator('.tile')).toHaveCount(6);
  await expect(page.getByTestId('plan')).toHaveCount(0); // Plan and usage waits for Phase 1.5 (LF85)
  await expect(page.getByRole('button', { name: /Refresh/ })).toHaveCount(0);

  // The help panel explains the numbers and closes with Escape.
  await page.getByRole('button', { name: 'How these numbers work' }).click();
  await expect(page.getByTestId('help-panel')).toContainText('Weeks start on Monday');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('help-panel')).toHaveCount(0);

  // Five rows of 8 + 4 columns at 1440: the right cards sit beside the left ones.
  const left = (await page.getByTestId('waiting').boundingBox())!;
  const right = (await page.getByTestId('key-numbers').boundingBox())!;
  expect(right.x).toBeGreaterThan(left.x + left.width - 1);
});

test('LF49 A2 workspace with no courses: Get started and empty sections say what to do', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, fx.users.otherAdmin, fx.other);

  const gs = page.getByTestId('get-started');
  await expect(gs).toBeVisible();
  await expect(gs).toContainText('of 5');
  await expect(gs.getByRole('link', { name: 'Create course' })).toBeVisible();
  await expect(page.getByTestId('busiest')).toContainText('No courses yet.');
  await expect(page.getByTestId('trend')).toContainText('Your chart starts with the first enrolment.');
  await expect(page.getByTestId('due-ahead')).toContainText('No due dates in the next 4 weeks.');
  await expect(page.getByText('Could not load this part.')).toHaveCount(0);
});

// User 2026-11-14: the dashboard must be simple and work on a phone too.
test('LF49 phone (390 px): nothing is cut off inside any card', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, fx.users.admin);
  await expect(page.getByTestId('waiting')).toBeVisible();
  const cut = await page.locator('.card, .gs').evaluateAll((cards) =>
    cards.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.getAttribute('data-testid') ?? c.className));
  expect(cut, 'cards whose content is wider than the card').toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
