// e2e-real/required-lesson-op176.real.spec.ts: OP176 (DEC-218 Q11). A course needs at least one
// required lesson, or no learner can complete it. The publish checklist shows a red row for it; on a
// published course the last required lesson cannot be made Optional (the switch shows Yes again and
// the banner says why) or deleted (the delete dialog says why and Delete is disabled).
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const REFUSED = 'A published course needs at least one required lesson, or no learner can complete it. Make another lesson required first.';
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

/** A course with two quiz lessons ("First check" required, "Second check" optional). */
async function makeCourse(api: APIRequestContext, stamp: number) {
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP176 ${stamp}`, short_description: 'Short' } }));
  const id = course['id'] as string;
  const mod = await ok(await api.post(`/api/v1/admin/courses/${id}/modules`, { data: { title: `Mod ${stamp}` } }));
  const lessons: string[] = [];
  for (const title of ['First check', 'Second check']) {
    const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title, content_type: 'quiz' } }));
    lessons.push(lesson['id'] as string);
    const quiz = (await ok(await api.get(`/api/v1/admin/lessons/${lesson['id']}/quiz`))) as unknown as { id: string };
    await ok(await api.post(`/api/v1/admin/quizzes/${quiz.id}/questions`, {
      data: { question_type: 'single_choice', question_text: 'Pick A', options: [{ option_text: 'A', is_correct: true }, { option_text: 'B' }] },
    }));
  }
  await ok(await api.patch(`/api/v1/admin/lessons/${lessons[1]}`, { data: { is_required: false } }));
  await ok(await api.patch(`/api/v1/admin/courses/${id}`, {
    data: { cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  return { id, moduleTitle: `Mod ${stamp}`, lessons };
}

async function openBuilder(page: Page, courseId: string): Promise<void> {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${courseId}`));
}

const requiredTile = (page: Page) => page.locator('.settings-tile').filter({ has: page.locator('.settings-tile__label', { hasText: /^Required$/ }) });

test('OP176-A1 draft course with no required lesson: the publish checklist shows the red row', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await makeCourse(api, Date.now());
  await ok(await api.patch(`/api/v1/admin/lessons/${c.lessons[0]}`, { data: { is_required: false } }));
  await openBuilder(page, c.id);

  await page.getByRole('button', { name: /Publish/ }).first().click();
  const row = page.locator('.gate-row').filter({ hasText: 'At least one lesson must be required' });
  await expect(row).toBeVisible();
  await expect(row).toHaveClass(/gate-row--failed/);
  await expect(row).toContainText('Open a lesson and switch Required on.');
  await expect(page.getByRole('button', { name: 'Publish course' })).toBeDisabled();
  await api.dispose();
});

test('OP176-A2 published course: the last required lesson cannot be made Optional or deleted, and the screen says why', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await makeCourse(api, Date.now());
  await ok(await api.post(`/api/v1/admin/courses/${c.id}/publish`));
  await openBuilder(page, c.id);

  // Required switch: refused, the banner says why, the switch shows Yes again.
  await page.getByText('First check').first().click();
  await expect(requiredTile(page)).toContainText('Yes');
  const saved = page.waitForResponse((r) => r.url().includes(`/admin/lessons/${c.lessons[0]}`) && r.request().method() === 'PATCH');
  await requiredTile(page).locator('label.toggle').click();
  expect((await saved).status()).toBe(409);
  await expect(page.locator('.builder-error')).toHaveText(REFUSED);
  await expect(requiredTile(page)).toContainText('Yes');
  await expect(requiredTile(page).locator('input[type="checkbox"]')).toBeChecked();
  expect(((await ok(await api.get(`/api/v1/admin/lessons/${c.lessons[0]}`))) as { is_required: boolean }).is_required).toBe(true);

  // Delete lesson: the dialog says why and Delete is disabled.
  const dialog = page.locator('.dmodal');
  await page.getByRole('button', { name: 'Delete lesson' }).last().click();
  await expect(dialog.getByText("This is the only required lesson of this published course, so it can't be deleted.", { exact: false })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Delete lesson' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // Delete module: the same reason for the module.
  await page.getByText(c.moduleTitle).first().click();
  await page.getByRole('button', { name: 'Delete module' }).click();
  await expect(dialog.getByText("This module holds every required lesson of this published course, so it can't be deleted.", { exact: false })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Delete module' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  // With another required lesson, the switch works.
  await ok(await api.patch(`/api/v1/admin/lessons/${c.lessons[1]}`, { data: { is_required: true } }));
  await page.reload();
  await page.getByText('First check').first().click();
  const saved2 = page.waitForResponse((r) => r.url().includes(`/admin/lessons/${c.lessons[0]}`) && r.request().method() === 'PATCH');
  await requiredTile(page).locator('label.toggle').click();
  expect((await saved2).ok()).toBe(true);
  await expect(requiredTile(page)).toContainText('Optional');
  await api.dispose();
});
