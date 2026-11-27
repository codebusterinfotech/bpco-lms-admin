// e2e-real/re-enrol-detail.real.spec.ts: OP143, after "Re-enrol learner" the enrolment detail page
// shows the new enrolment straight away (Active, new due date), not the old cancelled one.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient, testCategoryId } from './fixtures';

test('OP143 after Re-enrol the detail page shows the new active enrolment without a reload', async ({ page }) => {
  const A = fx.users.admin;
  const L = fx.users.plain;
  const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };

  // A published one-lesson course, assigned to the plain learner with no due date, then cancelled.
  const admin = await signedInClient(A.email, A.password);
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `OP143 re-enrol ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await admin.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/publish`));
  const plainId = await memberId(admin, L.email);
  const assigned = await ok(await admin.post('/api/v1/admin/enrolments', { data: { course_id: course['id'], targets: { user_ids: [plainId] }, notify_in_app: false } }));
  const oldId = (assigned['created_enrolment_ids'] as string[])[0];
  await ok(await admin.post(`/api/v1/admin/enrolments/${oldId}/cancel`, { data: { reason: 'OP143 check' } }));
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course['id']}/enrolments/${oldId}`));
  await expect(page.locator('.lstatus')).toHaveText('Cancelled');
  await expect(page.locator('.snap-value').filter({ hasText: 'No due date' })).toHaveCount(1);

  // Re-enrol with the default "in N days" due date.
  await page.locator('.action-item', { hasText: 'Re-enrol' }).click();
  const saved = page.waitForResponse((r) => r.url().includes(`/enrolments/${oldId}/re-enrol`) && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Re-enrol learner' }).click();
  const res = await saved;
  expect(res.status()).toBe(201);
  const newId = ((await res.json()) as { new_enrolment?: { id: string } }).new_enrolment?.id ?? '';
  expect(newId).not.toBe('');
  expect(newId).not.toBe(oldId);

  // Same page, no reload: the address and the data are the new enrolment's.
  await expect(page).toHaveURL(new RegExp(`/enrolments/${newId}$`));
  await expect(page.locator('.lstatus')).toHaveText('Active');
  await expect(page.locator('.snap-value').filter({ hasText: 'No due date' })).toHaveCount(0);
  await expect(page.locator('.action-item', { hasText: 'Re-enrol' })).toHaveClass(/action-item--disabled/);
  await expect(page.locator('.action-item', { hasText: 'Change due date' })).not.toHaveClass(/action-item--disabled/);
});
