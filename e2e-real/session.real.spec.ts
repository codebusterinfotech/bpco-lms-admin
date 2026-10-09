// e2e-real/session.real.spec.ts — renew-and-retry + "Keep me signed in" (BP-1.4, DEC-22, GL-44).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const signIn = async (page: Page, keep = true) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  const box = page.getByLabel('Keep me signed in');
  await expect(box).toBeChecked(); // ticked by default
  if (!keep) await box.uncheck();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

const cookie = async (page: Page, name: string) => (await page.context().cookies()).find((c) => c.name === name);

test('an expired access token is renewed silently; the next page still loads', async ({ page }) => {
  await signIn(page);
  await page.context().clearCookies({ name: 'elevity_auth' }); // what the browser does after 1 hour

  await page.getByRole('link', { name: 'Users', exact: true }).first().click();
  await expect(page).toHaveURL(adminUrl('/users'));
  await expect(page.getByRole('heading', { name: 'Users', exact: true })).toBeVisible();
  await expect.poll(async () => !!(await cookie(page, 'elevity_auth'))).toBe(true);
  await expect(page.getByText('Session expired')).toHaveCount(0);
});

test('"Keep me signed in": an admin gets 30 days; unticked gives browser-session cookies', async ({ page }) => {
  await signIn(page);
  const days = ((await cookie(page, 'elevity_refresh'))!.expires - Date.now() / 1000) / 86400;
  expect(days).toBeGreaterThan(29);
  expect(days).toBeLessThan(31);

  await page.context().clearCookies();
  await signIn(page, false);
  expect((await cookie(page, 'elevity_auth'))!.expires).toBe(-1);
  expect((await cookie(page, 'elevity_refresh'))!.expires).toBe(-1);
});
