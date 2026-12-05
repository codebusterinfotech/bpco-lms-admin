// e2e-real/publish-checklist-op187.real.spec.ts: OP187 (batch 5 answers 2026-12-05).
// The Publish button's "N to go" and the drawer's "N things to fix" count the red rows; the red
// "Every lesson has its content" row names each lesson as a link that opens it; no "Owner assigned" row.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';

test('two lessons without content: one red row naming both, "1 to go", and a name opens its lesson', async ({ page }) => {
  const admin = await signedInClient(A.email, A.password);
  const course = await (await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `OP187 drawer ${Date.now()}`, short_description: 'x' } })).json();
  await admin.patch(`/api/v1/admin/courses/${course.id}`, { data: { cover_image_url: GIF } });
  const mod = await (await admin.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'M' } })).json();
  const done = await (await admin.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Done lesson', content_type: 'text' } })).json();
  await admin.patch(`/api/v1/admin/lessons/${done.id}/text`, { data: { content_html: '<p>Read me.</p>' } });
  await admin.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'OP187 empty one', content_type: 'text' } });
  await admin.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'OP187 empty two', content_type: 'text' } });
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course.id}`));

  const publish = page.getByRole('button', { name: /^Publish/ });
  await expect(publish).toContainText('1 to go');
  await publish.click();
  await expect(page.locator('.status-banner__title')).toHaveText('1 thing to fix before publishing');
  await expect(page.locator('.gate-label', { hasText: 'Owner assigned' })).toHaveCount(0);
  const red = page.locator('.gate-row--failed', { hasText: 'Every lesson has its content' });
  await expect(red.getByTestId('gate-items').locator('button')).toHaveText(['OP187 empty one', 'OP187 empty two']);

  await red.getByRole('button', { name: 'OP187 empty two' }).click();
  await expect(page.locator('.drawer__title')).toHaveCount(0);
  await expect(page.locator('.tab--active')).toContainText('Content');
  await expect.poll(async () => page.locator('input').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toContain('OP187 empty two');
});
