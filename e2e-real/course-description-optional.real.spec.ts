// e2e-real/course-description-optional.real.spec.ts: LF25, the course Full description is optional
// on the builder and for publishing (user 2026-11-07, B: no nudge in the checklist).
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('LF25 a course without a full description shows no warning, says optional, and is ready to publish', async ({ page }) => {
  const A = fx.users.admin;
  const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };
  const admin = await signedInClient(A.email, A.password);
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `LF25 no description ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await admin.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, { data: { cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' } }));
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  await page.goto(adminUrl(`/courses/${course['id']}`));
  await expect(page.getByText('Course basics').first()).toBeVisible();
  await expect(page.locator('.basics-row__warn')).toHaveCount(0);
  await expect(page.locator('.field__label', { hasText: 'Full description' })).toContainText('optional');

  await page.getByRole('button', { name: /^Publish/ }).first().click();
  await expect(page.getByText('Ready to publish')).toBeVisible();
  await expect(page.getByText('Full description set')).toHaveCount(0);
});
