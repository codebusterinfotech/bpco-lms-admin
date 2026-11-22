// e2e-real/return-after-sign-in.real.spec.ts: LF61. A signed-out admin who opens a link to a page
// signs in and lands on that page, not the dashboard. The page is kept in the browser tab
// (works for password, two-factor and the Google round trip), only this app's own pages are
// accepted, it is used once, and it expires after 30 minutes.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const KEY = 'eh.admin.returnTo';

const signIn = async (page: Page) => {
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};
const newCourse = async () => {
  const api = await signedInClient(A.email, A.password);
  const c = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF61 link ${Date.now()}`, short_description: 'x' } })).json();
  await api.dispose();
  return c.id as string;
};

test.describe('Back to the linked page after sign-in (LF61)', () => {
  test('a signed-out course link: sign in, then that course opens', async ({ page }) => {
    const id = await newCourse();
    await page.goto(adminUrl(`/courses/${id}`));
    await expect(page).toHaveURL(/\/admin\/login/);
    await signIn(page);
    await expect(page).toHaveURL(adminUrl(`/courses/${id}`));
    // Used once: it is gone after landing.
    expect(await page.evaluate((k) => sessionStorage.getItem(k), KEY)).toBeNull();
  });

  test('an outside address is never followed: the dashboard opens', async ({ page }) => {
    await page.goto(adminUrl('/login'));
    for (const bad of ['//evil.example/x', 'https://evil.example/x', '/login']) {
      await page.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify({ url: v, at: Date.now() })), [KEY, bad]);
      await page.reload();
      await signIn(page);
      await expect(page).toHaveURL(adminUrl('/'));
      await page.evaluate(() => fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }));
      await page.goto(adminUrl('/login'));
    }
  });

  test('back from Google (the app opens at its root, signed in): the linked page opens', async ({ page }) => {
    const id = await newCourse();
    await page.goto(adminUrl('/login'));
    await signIn(page);
    await expect(page).toHaveURL(adminUrl('/'));
    await page.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify({ url: v, at: Date.now() })), [KEY, `/courses/${id}`]);
    await page.goto(adminUrl('/')); // how the Google round trip comes back
    await expect(page).toHaveURL(adminUrl(`/courses/${id}`));
  });

  test('an old note (over 30 minutes) is ignored', async ({ page }) => {
    const id = await newCourse();
    await page.goto(adminUrl('/login'));
    await page.evaluate(([k, v]) => sessionStorage.setItem(k, JSON.stringify({ url: v, at: Date.now() - 31 * 60_000 })), [KEY, `/courses/${id}`]);
    await signIn(page);
    await expect(page).toHaveURL(adminUrl('/'));
  });
});
