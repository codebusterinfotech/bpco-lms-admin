// e2e-real/drip-change-confirm-op170.real.spec.ts: OP170 (DEC-218 Q5, user 2026-12-03 a). On a published
// course that has learners, Settings asks before it changes the drip mode, unlock granularity or date
// basis; nothing is saved until "Change it", and Cancel keeps the old value. A course with no learners
// saves at once. The "How drip modes work" help says completed lessons stay open.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient, testCategoryId } from './fixtures';

const MESSAGE = 'This course is published and has learners. Learners keep the lessons they have completed. Unfinished lessons follow the new rule.';
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

/** A course with one quiz lesson; published and assigned to the plain learner when asked. */
async function makeCourse(api: APIRequestContext, publishedWithLearner: boolean): Promise<string> {
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP170 drip ${Date.now()}`, short_description: 'Short' } }));
  const id = course['id'] as string;
  if (!publishedWithLearner) return id;
  const mod = await ok(await api.post(`/api/v1/admin/courses/${id}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Check', content_type: 'quiz' } }));
  const quiz = (await ok(await api.get(`/api/v1/admin/lessons/${lesson['id']}/quiz`))) as unknown as { id: string };
  await ok(await api.post(`/api/v1/admin/quizzes/${quiz.id}/questions`, {
    data: { question_type: 'single_choice', question_text: 'Pick A', options: [{ option_text: 'A', is_correct: true }, { option_text: 'B' }] },
  }));
  await ok(await api.patch(`/api/v1/admin/courses/${id}`, {
    data: { cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await api.post(`/api/v1/admin/courses/${id}/publish`));
  await ok(await api.post('/api/v1/admin/enrolments', { data: { course_id: id, targets: { user_ids: [await memberId(api, fx.users.plain.email)] }, notify_in_app: false } }));
  return id;
}

async function openSettings(page: Page, courseId: string): Promise<void> {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.tab', { hasText: 'Settings' }).click();
}

const card = (page: Page, label: string) => page.locator('.radio-card').filter({ has: page.locator('.radio-card__label', { hasText: new RegExp(`^${label.replace(/[+]/g, '\\+')}$`) }) });
const dialog = (page: Page) => page.locator('.p-confirmdialog');
const saved = async (api: APIRequestContext, id: string) => (await ok(await api.get(`/api/v1/admin/courses/${id}`))) as Record<string, string | null>;

test('OP170-A1 published course with learners: each drip change asks first; Cancel keeps the old value, Change it saves', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const id = await makeCourse(api, true);
  await openSettings(page, id);

  // Drip mode: Cancel keeps Free, nothing saved.
  await card(page, 'Sequential — by lesson').click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText('Change how lessons open?');
  await expect(dialog(page)).toContainText(MESSAGE);
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(card(page, 'Free')).toHaveClass(/radio-card--selected/);
  expect((await saved(api, id)).drip_mode).toBe('free');

  // Change it: saved.
  await card(page, 'Scheduled').click();
  const patched = page.waitForResponse((r) => r.url().includes(`/admin/courses/${id}`) && r.request().method() === 'PATCH');
  await dialog(page).getByRole('button', { name: 'Change it' }).click();
  expect((await patched).ok()).toBe(true);
  await expect(card(page, 'Scheduled')).toHaveClass(/radio-card--selected/);
  const afterMode = await saved(api, id);
  expect([afterMode.drip_mode, afterMode.schedule_granularity, afterMode.schedule_date_mode]).toEqual(['scheduled', 'module', 'relative_enrolment']);

  // Unlock granularity: Cancel shows the saved value again.
  const granularity = page.getByRole('combobox', { name: 'Unlock granularity' });
  await granularity.click();
  await page.getByRole('option', { name: 'Per lesson' }).click();
  await expect(dialog(page)).toContainText(MESSAGE);
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(granularity).toContainText('Per module');
  expect((await saved(api, id)).schedule_granularity).toBe('module');
  // Closing the box with Escape is the same as Cancel.
  await granularity.click();
  await page.getByRole('option', { name: 'Per lesson' }).click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(granularity).toContainText('Per module');
  expect((await saved(api, id)).schedule_granularity).toBe('module');

  // Date basis: Change it saves.
  const basis = page.getByRole('combobox', { name: 'Date basis' });
  await basis.click();
  await page.getByRole('option', { name: 'Fixed date' }).click();
  const patched2 = page.waitForResponse((r) => r.url().includes(`/admin/courses/${id}`) && r.request().method() === 'PATCH');
  await dialog(page).getByRole('button', { name: 'Change it' }).click();
  expect((await patched2).ok()).toBe(true);
  expect((await saved(api, id)).schedule_date_mode).toBe('absolute');
  await expect(basis).toContainText('Fixed date');
  await api.dispose();
});

test('OP170-A2 a course with no learners saves a drip change at once, and the help says completed lessons stay open', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const id = await makeCourse(api, false);
  await openSettings(page, id);

  const patched = page.waitForResponse((r) => r.url().includes(`/admin/courses/${id}`) && r.request().method() === 'PATCH');
  await card(page, 'Sequential — by lesson').click();
  expect((await patched).ok()).toBe(true);
  await expect(dialog(page)).toHaveCount(0);
  expect((await saved(api, id)).drip_mode).toBe('sequential_lesson');

  await page.getByRole('button', { name: 'How drip modes work' }).click();
  await expect(page.getByText('a lesson a learner has completed never locks again, even if you change the drip rule later. Their unfinished lessons follow the new rule.')).toBeVisible();
  await api.dispose();
});
