// e2e-real/thumbnail-remove-op195.real.spec.ts: OP195 (batch 9, user 2026-12-06). The optional square
// thumbnail can be removed in Course basics (learners then see the cover cut to a square). The cover is
// required to publish, so it has no Remove: it can only be replaced. Remove shows only when there is a
// thumbnail, and it stays removed after a reload.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
// A 1 x 1 picture is enough: only that a thumbnail exists matters here.
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

test('OP195 the square thumbnail has Remove; the cover has none; removed stays removed', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const res = await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP195 thumb ${Date.now()}`, short_description: 'Short' } });
  expect(res.ok()).toBe(true);
  const courseId = (await res.json()).id as string;
  const thumbnail = async () => (await (await api.get(`/api/v1/admin/courses/${courseId}`)).json()).thumbnail_url;

  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.basics-row').click();
  const remove = page.locator('.thumb-remove');
  // No thumbnail yet: no Remove.
  await expect(page.locator('.thumb-zone')).toContainText('Click to upload');
  await expect(remove).toHaveCount(0);

  // With a cover and a thumbnail: Remove shows for the thumbnail only.
  expect((await api.patch(`/api/v1/admin/courses/${courseId}`, { data: { cover_image_url: GIF, thumbnail_url: GIF } })).ok()).toBe(true);
  await page.reload();
  await page.locator('.basics-row').click();
  await expect(page.locator('.thumb-img')).toBeVisible();
  await expect(page.locator('.cover-img')).toBeVisible();
  await expect(remove).toHaveCount(1);
  await expect(remove).toHaveText('Remove');

  const saved = page.waitForResponse((r) => r.url().endsWith(`/admin/courses/${courseId}`) && r.request().method() === 'PATCH');
  await remove.click();
  expect((await saved).ok()).toBe(true);
  await expect(page.locator('.thumb-img')).toHaveCount(0);
  await expect(page.locator('.thumb-zone')).toContainText('Click to upload');
  await expect(remove).toHaveCount(0);
  await expect(page.getByText('Thumbnail removed.')).toBeVisible();
  expect(await thumbnail()).toBeNull();

  // Still gone after a reload, and the cover is untouched.
  await page.reload();
  await page.locator('.basics-row').click();
  await expect(page.locator('.thumb-img')).toHaveCount(0);
  await expect(page.locator('.cover-img')).toBeVisible();
  await api.dispose();
});
