// e2e-real/sidebar-icons.real.spec.ts: LF38, every admin sidebar item has an icon (Notifications
// under Settings had an empty one, because its key had no icon).
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

test('LF38 every sidebar item shows an icon, including Settings → Notifications', async ({ page }) => {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  const items = page.locator('a.nav-item');
  await expect(items.filter({ hasText: 'Notifications' })).toHaveCount(1);
  const empty = await items.evaluateAll((els) =>
    els.filter((a) => (a.querySelector('svg.nav-icon')?.childElementCount ?? 0) === 0).map((a) => a.textContent?.trim()),
  );
  expect(empty, 'sidebar items without an icon').toEqual([]);
});
