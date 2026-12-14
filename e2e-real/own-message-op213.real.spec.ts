// e2e-real/own-message-op213.real.spec.ts: OP213 (user 2026-12-10). A refused save in the course
// builder, the lesson editor or the quiz editor shows its reason once, in the screen's own red line;
// the global toast no longer repeats it. Screens without their own message keep the toast, whose
// 409 / 400 titles are now plain words ("Can't do this", "Please check the details").
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const toasts = (page: Page) => page.locator('.p-toast-message');
const REFUSED = { error: { code: 'op213_test', message: 'Refused for the OP213 check.' } };

/** A course with a required quiz lesson (one saved question) and an optional text lesson. */
async function makeCourse(api: APIRequestContext) {
  const title = `OP213 ${Date.now()}`;
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const id = course['id'] as string;
  await ok(await api.patch(`/api/v1/admin/courses/${id}`, { data: { cover_image_url: GIF } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${id}/modules`, { data: { title: 'Module' } }));
  const quizLesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Quiz lesson', content_type: 'quiz' } }));
  const quiz = await ok(await api.get(`/api/v1/admin/lessons/${quizLesson['id']}/quiz`));
  await ok(await api.post(`/api/v1/admin/quizzes/${quiz['id']}/questions`, {
    data: { question_type: 'single_choice', question_text: 'Saved question one', options: [{ option_text: 'Yes', is_correct: true }, { option_text: 'No', is_correct: false }] },
  }));
  const text = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Text lesson', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${text['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${text['id']}`, { data: { is_required: false } }));
  return { id, quizLessonId: quizLesson['id'] as string, textLessonId: text['id'] as string };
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

test('OP213-1 builder: switching the last required lesson to Optional shows the red line only, no toast', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await makeCourse(api);
  await ok(await api.post(`/api/v1/admin/courses/${c.id}/publish`));
  await api.dispose();
  await openBuilder(page, c.id);

  await page.locator('.lesson-row', { hasText: 'Quiz lesson' }).click();
  const saved = page.waitForResponse((r) => r.url().includes(`/admin/lessons/${c.quizLessonId}`) && r.request().method() === 'PATCH');
  await requiredTile(page).locator('label.toggle').click();
  expect((await saved).status()).toBe(409);
  await expect(page.locator('.builder-error')).toContainText('A published course needs at least one required lesson');
  await page.waitForTimeout(500); // a toast would show at once; give it time to appear
  await expect(toasts(page)).toHaveCount(0);
});

test('OP213-2 lesson editor: a refused completion switch shows the editor line only, no toast', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await makeCourse(api);
  await api.dispose();
  await page.route(
    (u) => u.pathname.endsWith(`/admin/lessons/${c.textLessonId}`),
    (route) => (route.request().method() === 'PATCH' && (route.request().postData() ?? '').includes('complete_on_open')
      ? route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify(REFUSED) })
      : route.fallback()),
  );
  await openBuilder(page, c.id);

  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  const sw = page.getByLabel('Completion rule');
  await expect(sw).toBeEnabled();
  await page.locator('label.toggle', { has: sw }).click(); // the checkbox itself is hidden; the switch is its label
  await expect(page.locator('.editor__error')).toHaveText('Could not update the completion rule. Refused for the OP213 check.');
  await page.waitForTimeout(500);
  await expect(toasts(page)).toHaveCount(0);
});

test('OP213-3 quiz editor: a refused question delete shows the editor line only, no toast', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await makeCourse(api);
  await api.dispose();
  await page.route(
    (u) => u.pathname.includes('/questions/'),
    (route) => (route.request().method() === 'DELETE'
      ? route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify(REFUSED) })
      : route.fallback()),
  );
  await openBuilder(page, c.id);

  await page.locator('.lesson-row', { hasText: 'Quiz lesson' }).click();
  await page.getByText('Questions', { exact: true }).click(); // the section opens collapsed
  const card = page.locator('.q-card', { hasText: 'Saved question one' });
  await card.locator('.q-collapsed').click();
  await card.getByTitle('Delete question').click();
  await page.locator('.p-confirmdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('.editor__error')).toHaveText('Refused for the OP213 check.');
  await page.waitForTimeout(500);
  await expect(toasts(page)).toHaveCount(0);
});

test('OP213-4 a screen without its own message still shows the toast, titled in plain words', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await makeCourse(api);
  await api.dispose();
  // The builder reads the full lesson when one is opened, and shows nothing itself if that fails.
  await page.route(
    (u) => u.pathname.endsWith(`/admin/lessons/${c.textLessonId}`),
    (route) => (route.request().method() === 'GET'
      ? route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify(REFUSED) })
      : route.fallback()),
  );
  await openBuilder(page, c.id);

  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await expect(toasts(page)).toHaveCount(1);
  await expect(toasts(page)).toContainText("Can't do this");
  await expect(toasts(page)).toContainText('Refused for the OP213 check.');
  await expect(toasts(page)).not.toContainText('Conflict');
});
