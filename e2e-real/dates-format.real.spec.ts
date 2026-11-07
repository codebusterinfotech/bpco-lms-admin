// e2e-real/dates-format.real.spec.ts: LF44 (user 2026-11-08). Dates do not follow the browser's own
// format: in a US-English browser "5 Oct" must not show as "10/5/2026" (read as 10 May in India).
// The API answers are given a fixed old login and joining date so the full date is shown.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient } from './fixtures';

test.use({ locale: 'en-US', timezoneId: 'Asia/Kolkata' });

const LOGIN = '2026-10-05T09:34:00Z'; // 3:04 PM IST, 5 Oct 2026

test('LF44 Users list and Edit user show "5 Oct 2026" in a US-English browser', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const id = await memberId(api, A.email);

  await page.route('**/api/v1/users?**', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    for (const u of body.items ?? []) u.lastLoginAt = LOGIN;
    await route.fulfill({ response: res, json: body });
  });
  await page.route(`**/api/v1/users/${id}`, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    body.lastLoginAt = LOGIN;
    body.joiningDate = '2026-10-05';
    await route.fulfill({ response: res, json: body });
  });

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await page.goto(adminUrl('/users'));
  await expect(page.locator('.last-login').first()).toHaveText('5 Oct 2026');

  await page.goto(adminUrl(`/users/${id}/edit`));
  await expect(page.locator('.metadata-value', { hasText: '5 Oct 2026, 3:04 PM' })).toBeVisible();
  await expect(page.locator('.metadata-value', { hasText: /^5 Oct 2026$/ })).toBeVisible();
});
