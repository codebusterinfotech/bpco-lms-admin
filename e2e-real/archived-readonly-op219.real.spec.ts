// e2e-real/archived-readonly-op219.real.spec.ts: OP219 (user 2026-12-10). An archived course's
// Content tab is read-only, like Settings: a note says why and where to unarchive, every edit
// control in the builder, the lesson editor and the quiz editor is off or gone, and nothing sends a
// save. Looking around still works (lesson list, opening lessons, help tips). Unarchive = editable.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const NOTE_OWNER = 'This course is archived, so nothing in it can be changed. To make changes, unarchive it in Settings › Danger zone.';
const NOTE_COLLAB = 'This course is archived, so nothing in it can be changed. The course owner or a workspace admin can unarchive it.';
const PASSWORD = 'Collab@12345';
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

/** A published course (module "Module", text lesson, quiz lesson with one question), then archived. */
async function archivedCourse(api: APIRequestContext, beforeArchive?: (courseId: string) => Promise<void>) {
  const title = `OP219 ${Date.now()}`;
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const id = course['id'] as string;
  await ok(await api.patch(`/api/v1/admin/courses/${id}`, { data: { cover_image_url: GIF } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${id}/modules`, { data: { title: 'Module' } }));
  const text = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Text lesson', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${text['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  const quizLesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Quiz lesson', content_type: 'quiz' } }));
  const quiz = await ok(await api.get(`/api/v1/admin/lessons/${quizLesson['id']}/quiz`));
  await ok(await api.post(`/api/v1/admin/quizzes/${quiz['id']}/questions`, {
    data: { question_type: 'single_choice', question_text: 'Saved question one', options: [{ option_text: 'Yes', is_correct: true }, { option_text: 'No', is_correct: false }] },
  }));
  await ok(await api.post(`/api/v1/admin/courses/${id}/publish`));
  if (beforeArchive) await beforeArchive(id);
  await ok(await api.post(`/api/v1/admin/courses/${id}/archive`, { data: {} }));
  return { id };
}

async function signIn(page: Page, email = fx.users.admin.email, password = fx.users.admin.password): Promise<void> {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Every request that would change something (any write to the admin API). */
const writesSeen = (page: Page): string[] => {
  const seen: string[] = [];
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname;
    // OP174: the app sends the browser time zone once per app session after sign-in; not a course save
    if (path === '/api/v1/admin/tenant-settings/browser-time-zone') return;
    if (r.url().includes('/api/v1/admin/') && r.method() !== 'GET') seen.push(`${r.method()} ${path}`);
  });
  return seen;
};

test('OP219-1 archived: the note shows, and course basics, modules and lesson settings cannot be changed', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await archivedCourse(api);
  await api.dispose();
  await signIn(page);
  await page.goto(adminUrl(`/courses/${c.id}`));

  await expect(page.getByTestId('builder-readonly')).toHaveText(NOTE_OWNER);
  await expect(page.getByRole('button', { name: /^Publish/ })).toHaveCount(0);
  // Course basics
  await expect(page.locator('#cb-title')).toBeDisabled();
  await expect(page.locator('#cb-short-description')).toBeDisabled();
  await expect(page.locator('.rte-desc .ql-editor')).toHaveAttribute('contenteditable', 'false');
  await expect(page.locator('.cover-zone')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('.thumb-zone')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByRole('button', { name: /Add module|Add first module/ })).toHaveCount(0);
  await expect(page.locator('.add-lesson-row')).toHaveCount(0);
  await expect(page.locator('.module-row').first()).not.toHaveAttribute('draggable', 'true');
  await expect(page.locator('.lesson-row').first()).not.toHaveAttribute('draggable', 'true');
  // Module panel
  await page.locator('.module-row', { hasText: 'Module' }).click();
  await expect(page.locator('.mo-title')).toBeDisabled();
  await expect(page.locator('.add-lesson-panel')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete module' })).toHaveCount(0);
  await expect(page.locator('.lesson-card__del')).toHaveCount(0);
  // Lesson panel
  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await expect(page.locator('.lesson-title-input')).toBeDisabled();
  await expect(page.locator('.lesson-desc')).toBeDisabled();
  await expect(page.getByLabel('Required')).toBeDisabled();
  await expect(page.locator('.input-mini')).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Delete lesson' })).toHaveCount(0);
});

test('OP219-2 archived: a lesson opens, its editor cannot be changed, and help tips still work', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await archivedCourse(api);
  await api.dispose();
  await signIn(page);
  await page.goto(adminUrl(`/courses/${c.id}`));

  await expect(page.getByRole('button', { name: 'About the cover image' })).toBeEnabled();
  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await expect(page.locator('.rte-quill .ql-editor')).toContainText('Read me.');
  await expect(page.locator('.rte-quill .ql-editor')).toHaveAttribute('contenteditable', 'false');
  await expect(page.getByLabel('Completion rule')).toBeDisabled();
});

test('OP219-3 archived: the quiz editor shows its questions and settings, none can be changed', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await archivedCourse(api);
  await api.dispose();
  await signIn(page);
  await page.goto(adminUrl(`/courses/${c.id}`));

  await page.locator('.lesson-row', { hasText: 'Quiz lesson' }).click();
  await page.getByText('Questions', { exact: true }).click(); // the section opens collapsed
  const card = page.locator('.q-card', { hasText: 'Saved question one' });
  await card.locator('.q-collapsed').click();
  await expect(card.locator('.q-text-input')).toBeDisabled();
  await expect(card.locator('.opt-text').first()).toBeDisabled();
  await expect(card.locator('.q-points')).toBeDisabled();
  await expect(card.getByTitle('Delete question')).toHaveCount(0);
  await expect(card.locator('.add-opt-btn')).toHaveCount(0);
  await expect(page.locator('.add-q-types')).toHaveCount(0);
  await page.getByText('Quiz configuration', { exact: true }).click(); // the card opens collapsed
  await expect(page.locator('#qe-pass-mark')).toBeDisabled();
  await expect(page.getByTestId('apply-to-course-btn')).toBeDisabled();
});

test('OP219-4 archived: clicking around the Content tab sends no save', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await archivedCourse(api);
  await api.dispose();
  await signIn(page);
  await page.goto(adminUrl(`/courses/${c.id}`));
  const writes = writesSeen(page);

  // both zones are aria-disabled when archived; force the click to prove it does nothing
  await page.locator('.cover-zone').click({ force: true });
  await page.locator('.thumb-zone').click({ force: true });
  await page.locator('.module-row', { hasText: 'Module' }).click();
  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await page.locator('.settings-tile', { hasText: 'Required' }).locator('label.toggle').click({ force: true });
  await page.locator('.lesson-row', { hasText: 'Quiz lesson' }).click();
  await page.getByText('Questions', { exact: true }).click();
  const card = page.locator('.q-card', { hasText: 'Saved question one' });
  await card.locator('.q-collapsed').click();
  await card.locator('.opt-marker').nth(1).click({ force: true }); // aria-disabled when archived
  await page.waitForTimeout(1500); // any autosave would have gone by now
  expect(writes).toEqual([]);
});

test('OP219-5 after Unarchive the Content tab is editable again', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const c = await archivedCourse(api);
  await ok(await api.post(`/api/v1/admin/courses/${c.id}/unarchive`, { data: {} }));
  await api.dispose();
  await signIn(page);
  await page.goto(adminUrl(`/courses/${c.id}`));

  await expect(page.getByTestId('builder-readonly')).toHaveCount(0);
  await expect(page.locator('#cb-title')).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Add module' })).toBeVisible();
  await page.locator('.lesson-row', { hasText: 'Text lesson' }).click();
  await expect(page.getByLabel('Required')).toBeEnabled();
  await expect(page.locator('.rte-quill .ql-editor')).toHaveAttribute('contenteditable', 'true');
});

test('OP219-6 a collaborator on an archived course sees the collaborator line', async ({ page }) => {
  const stamp = Date.now();
  const email = `op219.collab.${stamp}@e2eco.test`;
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const made = await ok(await api.post('/api/v1/users', { data: { email, name: 'OP219 Collaborator', roles: ['learner', 'instructor'], password: PASSWORD, mustChangePassword: false } }));
  const c = await archivedCourse(api, async (id) => {
    await ok(await api.post(`/api/v1/admin/courses/${id}/collaborators`, { data: { user_id: made['id'] } }));
  });
  await api.dispose();
  await signIn(page, email, PASSWORD);
  await page.goto(adminUrl(`/courses/${c.id}`));

  await expect(page.getByTestId('builder-readonly')).toHaveText(NOTE_COLLAB);
});
