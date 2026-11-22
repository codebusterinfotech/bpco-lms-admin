// e2e-real/internal-words.real.spec.ts: LF23, admin screens never show our internal words
// (project phases, "tenant", the video supplier, developer notes, idempotency keys).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const INTERNAL = ['Module 8', 'Tenant', 'tenant', 'Bunny', 'media pipeline', 'Preflight', 'Idempotency', 'Stored inline', 'on blur'];

const expectNoInternalWords = async (page: Page, where: string) => {
  const text = await page.locator('main, [role="dialog"]').allInnerTexts();
  const all = text.join('\n');
  for (const w of INTERNAL) expect(all, `"${w}" shown on ${where}`).not.toContain(w);
};

test('LF23 admin screens use workspace words only; no dead Preview button', async ({ page }) => {
  const A = fx.users.admin;
  const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };
  // A published one-lesson course, so the builder and the Assign learners review step can open.
  const admin = await signedInClient(A.email, A.password);
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `LF23 words ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await admin.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/publish`));
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  await page.goto(adminUrl('/courses'));
  await expect(page.getByRole('heading', { name: 'Courses' })).toBeVisible();
  await expectNoInternalWords(page, 'Courses');

  await page.goto(adminUrl(`/courses/${course['id']}`));
  await expect(page.getByText('Course basics').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Preview$/ })).toHaveCount(0);
  await expectNoInternalWords(page, 'Course builder');

  await page.goto(adminUrl(`/courses/${course['id']}?tab=enrolments`));
  await page.getByRole('button', { name: /Assign learners/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText(fx.users.plain.email).click(); // the row toggles the selection
  await dialog.getByRole('button', { name: /Next: due date/ }).click();
  await dialog.getByRole('button', { name: /Next: review/ }).click();
  await expect(dialog.getByText('Before you assign')).toBeVisible();
  await expectNoInternalWords(page, 'Assign learners review');
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await page.goto(adminUrl('/settings'));
  await expect(page.getByText('Workspace logo').first()).toBeVisible();
  await expectNoInternalWords(page, 'Workspace settings');

  await page.goto(adminUrl('/settings/certificates'));
  await expect(page.getByText('Workspace logo').first()).toBeVisible();
  await expectNoInternalWords(page, 'Certificates settings');

  await page.goto(adminUrl('/users'));
  await expect(page.getByText('Workspace Admin').first()).toBeVisible();
  await expectNoInternalWords(page, 'Users');
});
