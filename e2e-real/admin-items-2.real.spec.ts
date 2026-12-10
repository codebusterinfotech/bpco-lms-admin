// e2e-real/admin-items-2.real.spec.ts: OP251, OP252 (user 2026-12-10, wording agreed).
// - OP251: the course builder's "leave while saving" and "leave with an unfinished quiz question", and the
//   quiz editor's "Delete this question?", ask in the app's own box, never the browser's.
// - OP252: an admin on a user link that does not exist sees "Person not found" with Back to Users and
//   Go to dashboard; a manager keeps "Member not found" with Back to team roster.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const PW = 'Member@12345';
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const signIn = async (page: Page, email = A.email, password = A.password) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};
/** Fails the test if the browser's own dialog ever opens. */
const noNativeDialog = (page: Page) => {
  const seen: string[] = [];
  page.on('dialog', async (d) => { seen.push(d.message()); await d.dismiss(); });
  return seen;
};
const box = (page: Page) => page.locator('.p-confirmdialog');

/** A course with a quiz lesson (one saved question) and a text lesson. */
async function quizCourse(api: APIRequestContext) {
  const title = `OP251 ${Date.now()}`;
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${course['id']}`, { data: { cover_image_url: GIF } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'Module' } }));
  const quizLesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Quiz lesson', content_type: 'quiz' } }));
  const quiz = await ok(await api.get(`/api/v1/admin/lessons/${quizLesson['id']}/quiz`));
  await ok(await api.post(`/api/v1/admin/quizzes/${quiz['id']}/questions`, {
    data: { question_type: 'single_choice', question_text: 'Saved question one', options: [{ option_text: 'Yes', is_correct: true }, { option_text: 'No', is_correct: false }] },
  }));
  await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Text lesson', content_type: 'text' } }));
  return { courseId: course['id'] as string };
}

test('OP251-1 quiz editor: deleting a saved question asks in the app box; Cancel keeps it, Delete removes it', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const { courseId } = await quizCourse(api);
  await api.dispose();
  const native = noNativeDialog(page);
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.lesson-row', { hasText: 'Quiz lesson' }).click();
  await page.getByText('Questions', { exact: true }).click(); // the section opens collapsed
  const card = page.locator('.q-card', { hasText: 'Saved question one' });
  await card.locator('.q-collapsed').click();

  await card.getByTitle('Delete question').click();
  await expect(box(page)).toContainText('Delete this question?');
  await expect(box(page)).toContainText('This cannot be undone.');
  await box(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(box(page)).toHaveCount(0);
  await expect(card).toBeVisible();

  await card.getByTitle('Delete question').click();
  const gone = page.waitForResponse((r) => r.url().includes('/questions/') && r.request().method() === 'DELETE');
  await box(page).getByRole('button', { name: 'Delete', exact: true }).click();
  expect((await gone).status()).toBeLessThan(300);
  await expect(page.locator('.q-card', { hasText: 'Saved question one' })).toHaveCount(0);
  expect(native).toEqual([]);
});

test('OP251-2 unfinished quiz question: another lesson asks in the app box; Keep editing stays, Leave anyway opens it', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const { courseId } = await quizCourse(api);
  await api.dispose();
  const native = noNativeDialog(page);
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.lesson-row', { hasText: 'Quiz lesson' }).click();
  await page.getByText('Questions', { exact: true }).click(); // the section opens collapsed
  await page.getByRole('button', { name: 'Single choice' }).click(); // a new, unfinished question
  await expect(page.locator('.q-card')).toHaveCount(2);

  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await expect(box(page)).toContainText('Leave the quiz editor?');
  await expect(box(page)).toContainText('You have an unfinished quiz question. It is saved only once it has its text, two options and the right answer. If you leave, the unfinished question will be lost.');
  await box(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(box(page)).toHaveCount(0);
  await expect(page.locator('.lesson-row', { hasText: 'Quiz lesson' })).toHaveClass(/lesson-row--selected/);
  await expect(page.locator('.q-card')).toHaveCount(2);

  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await box(page).getByRole('button', { name: 'Leave anyway' }).click();
  await expect(page.locator('.lesson-row', { hasText: 'Text lesson' })).toHaveClass(/lesson-row--selected/);
  expect(native).toEqual([]);
});

test('OP251-3 a save still running: leaving the builder asks in the app box; Stay keeps it, Leave anyway goes', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const { courseId } = await quizCourse(api);
  await api.dispose();
  const native = noNativeDialog(page);
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.basics-row').click();

  // Hold the cover save, so the builder is still saving when the admin leaves.
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(`**/api/v1/admin/courses/${courseId}`, async (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    await held;
    await route.continue();
  });
  await page.locator('input[type="file"][accept="image/png,image/jpeg,image/webp"]').first().setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('.field-info')).toHaveText('Uploading…');

  const coursesLink = page.locator('a[href$="/admin/courses"]').first();
  await coursesLink.click();
  await expect(box(page)).toContainText('Leave this page?');
  await expect(box(page)).toContainText('An upload or save is still in progress. If you leave now, those changes may be lost.');
  await box(page).getByRole('button', { name: 'Stay' }).click();
  await expect(box(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/courses/${courseId}`));

  await coursesLink.click();
  await box(page).getByRole('button', { name: 'Leave anyway' }).click();
  await expect(page).toHaveURL(/\/admin\/courses$/);
  release();
  expect(native).toEqual([]);
});

const MISSING = '00000000-0000-4000-8000-000000000000';

test('OP252 admin: a user link that does not exist shows "Person not found" with Back to Users and Go to dashboard', async ({ page }) => {
  await signIn(page);
  await page.goto(adminUrl(`/users/${MISSING}`));
  const nf = page.locator('.not-found');
  await expect(nf.locator('.not-found__title')).toHaveText('Person not found');
  await expect(nf.locator('.not-found__msg')).toHaveText('We could not find this person. They may have been deleted, or the link you followed may be out of date.');
  await expect(nf.getByRole('button', { name: /Go to dashboard/ })).toBeVisible();
  await expect(nf.getByRole('button', { name: /Back to team roster/ })).toHaveCount(0);
  await expect(page.getByText('Contact your admin')).toHaveCount(0);
  await nf.getByRole('button', { name: /Back to Users/ }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
});

test('OP252 manager: the same link keeps "Member not found" with Back to team roster', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const email = `op252.manager.${Date.now()}@e2eco.test`;
  await ok(await api.post('/api/v1/users', { data: { email, name: 'OP252 Manager', roles: ['manager'], password: PW, mustChangePassword: false } }));
  await api.dispose();
  await signIn(page, email, PW);
  await page.goto(adminUrl(`/users/${MISSING}`));
  const nf = page.locator('.not-found');
  await expect(nf.locator('.not-found__title')).toHaveText('Member not found');
  await expect(nf.getByRole('button', { name: /Back to team roster/ })).toBeVisible();
  await expect(nf.getByRole('button', { name: /Back to Users/ })).toHaveCount(0);
});
