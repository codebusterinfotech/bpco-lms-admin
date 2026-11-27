// e2e-real/quiz-defaults.real.spec.ts: OP160 step 11. Workspace "Quiz defaults" (Settings › General)
// are copied into each new quiz, and "Apply these settings to all quizzes in this course" really copies
// one quiz's settings to the other quizzes of its course.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};
const courseWithModule = async (api: APIRequestContext, title: string) => {
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'Module' } }));
  return { courseId: course['id'] as string, moduleId: mod['id'] as string };
};
const quizLesson = async (api: APIRequestContext, moduleId: string, title: string) => {
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${moduleId}/lessons`, { data: { title, content_type: 'quiz' } }));
  return ok(await api.get(`/api/v1/admin/lessons/${lesson['id']}/quiz`));
};

test('OP160-02 Settings › General › Quiz defaults: a change saves at once and the next new quiz starts with it', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const before = (await ok(await api.get('/api/v1/admin/tenant-settings')))['quiz_defaults'] as Record<string, unknown>;
  try {
    await signIn(page);
    await page.goto(adminUrl('/settings'));
    const section = page.getByTestId('quiz-defaults');
    await expect(section.getByRole('heading', { name: 'Quiz defaults' })).toBeVisible();
    await expect(section).toContainText('does not change quizzes that already exist');

    const saved = page.waitForResponse((r) => r.url().endsWith('/admin/tenant-settings') && r.request().method() === 'PATCH');
    await section.locator('#qd-pass-mark').fill('85');
    await section.locator('#qd-pass-mark').press('Enter');
    expect((await saved).status()).toBe(200);
    await expect(page.getByText('Quiz defaults saved', { exact: true })).toBeVisible();

    const saved2 = page.waitForResponse((r) => r.url().endsWith('/admin/tenant-settings') && r.request().method() === 'PATCH');
    await section.locator('.cfg-toggle', { hasText: 'Allow retakes after passing' }).locator('.toggle__slider').click();
    expect((await saved2).status()).toBe(200);

    // A wrong value is not saved and says why.
    await section.locator('#qd-pass-mark').fill('0');
    await section.locator('#qd-pass-mark').press('Enter');
    await expect(section.getByRole('alert')).toHaveText('Enter a whole number from 1 to 100.');
    await expect(section.locator('#qd-pass-mark')).toHaveValue('85');

    const { moduleId } = await courseWithModule(api, `OP160 defaults ${Date.now()}`);
    expect(await quizLesson(api, moduleId, 'New quiz')).toMatchObject({ pass_mark_percent: 85, allow_retake_after_pass: true });
  } finally {
    await ok(await api.patch('/api/v1/admin/tenant-settings', { data: { quiz_defaults: before } }));
    await api.dispose();
  }
});

test('OP160-03 Quiz configuration › Apply to all: after a confirm, the other quizzes of the course get these settings', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const { courseId, moduleId } = await courseWithModule(api, `OP160 apply ${Date.now()}`);
  const a = await quizLesson(api, moduleId, 'Quiz A');
  const b = await quizLesson(api, moduleId, 'Quiz B');
  await ok(await api.patch(`/api/v1/admin/quizzes/${a['id']}`, { data: { pass_mark_percent: 90, max_attempts: 2 } }));

  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.getByText('Quiz A', { exact: true }).first().click();
  await page.getByText('Quiz configuration', { exact: true }).click();
  await expect(page.locator('#qe-pass-mark')).toHaveValue('90');
  const row = page.getByTestId('apply-to-course');
  await expect(row).toContainText('1 other quiz in this course will get these settings.');
  await expect(row.locator('app-help-tip')).toHaveCount(1);

  await row.getByTestId('apply-to-course-btn').click();
  const dialog = page.getByRole('alertdialog', { name: 'Apply to all quizzes in this course?' });
  await expect(dialog).toContainText('Their questions, titles and instructions stay as they are.');
  const applied = page.waitForResponse((r) => r.url().includes('/apply-to-course'));
  await dialog.getByRole('button', { name: 'Apply to all' }).click();
  expect((await applied).status()).toBe(201);
  await expect(page.getByText('Settings applied', { exact: true })).toBeVisible();

  const after = await ok(await api.get(`/api/v1/admin/lessons/${b['lesson_id']}/quiz`));
  expect(after).toMatchObject({ pass_mark_percent: 90, max_attempts: 2, title: 'Quiz B' });
  await api.dispose();
});
