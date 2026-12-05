// e2e-real/course-delete.real.spec.ts: LF35, an admin deletes a course from the course list.
// Real sign-in, page and API. The admin types "delete" (the API checks it too); enrolled
// learners need the "I understand" tick; the read-only Deleted tab shows who deleted it,
// when, and when its files are removed. Instructors see no Delete and no Deleted tab.
// The API rules are covered by elevity-hub-api course-delete.e2e-spec.ts.
import { APIRequestContext, expect, Page, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
// OP198 (wording agreed 2026-12-05).
const DELETE_HELP = "It is removed from the course list and from your learners' My Courses, and stops counting towards your storage at once. Certificates already issued for it stay valid and stay in learners' libraries. You can't restore it yourself. After 30 days its videos and files are removed from storage.";
const DELETED_HELP = 'Deleted courses are kept for 30 days. After that, their videos and files are removed from storage. This can\'t be undone.';

const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const signIn = async (page: Page, email: string, password: string) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};
/** A published one-lesson course; returns its id. */
const makeCourse = async (api: APIRequestContext, title: string) => {
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${course['id']}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await api.post(`/api/v1/admin/courses/${course['id']}/publish`));
  return course['id'] as string;
};
const openDelete = async (page: Page, title: string) => {
  await page.goto(adminUrl('/courses'));
  const row = page.locator('tr', { hasText: title });
  await row.getByRole('button', { name: 'Row actions' }).click();
  await row.getByRole('menuitem', { name: 'Delete' }).click();
  return page.getByRole('dialog', { name: `Delete ${title}?` });
};
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const in30Days = () => new Date(Date.now() + 30 * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

test.describe('Delete a course (LF35)', () => {
  test('the admin types "delete" to delete; the Deleted tab shows who, when and the files date', async ({ page }) => {
    const api = await signedInClient(A.email, A.password);
    const title = `LF35 delete ${Date.now()}`;
    await makeCourse(api, title);
    await api.dispose();

    await signIn(page, A.email, A.password);
    const dialog = await openDelete(page, title);
    await expect(dialog).toContainText(DELETE_HELP);
    await expect(dialog.getByText('will lose it')).toHaveCount(0);
    const confirm = dialog.getByRole('button', { name: 'Delete course' });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Type delete to confirm').fill('delet');
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Type delete to confirm').fill('Delete');
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('Type delete to confirm').fill('delete');
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect(page.getByText('Course deleted')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('tr', { hasText: title })).toHaveCount(0);

    await page.getByRole('button', { name: 'Deleted', exact: true }).click();
    await expect(page.getByText(DELETED_HELP)).toBeVisible();
    const row = page.locator('tr', { hasText: title });
    await expect(row).toContainText(`Deleted on ${today()} by E2E Admin`);
    await expect(row).toContainText(`Files will be removed on ${in30Days()}`);
    await expect(row.getByRole('button')).toHaveCount(0); // read-only
    await expect(row.getByRole('link')).toHaveCount(0);
  });

  test('OP198: a cancelled enrolment is not counted, so no warning and no tick', async ({ page }) => {
    const api = await signedInClient(A.email, A.password);
    const title = `OP198 cancelled ${Date.now()}`;
    const courseId = await makeCourse(api, title);
    const plainId = await memberId(api, fx.users.plain.email);
    const assigned = await ok(await api.post('/api/v1/admin/enrolments', { data: { course_id: courseId, targets: { user_ids: [plainId] }, notify_in_app: false } }));
    await ok(await api.post(`/api/v1/admin/enrolments/${(assigned['created_enrolment_ids'] as string[])[0]}/cancel`, { data: { reason: 'OP198 check' } }));
    await api.dispose();

    await signIn(page, A.email, A.password);
    const dialog = await openDelete(page, title);
    await expect(dialog.getByText('will lose it')).toHaveCount(0);
    await dialog.getByLabel('Type delete to confirm').fill('delete');
    await expect(dialog.getByRole('button', { name: 'Delete course' })).toBeEnabled();
  });

  test('enrolled learners: the window says how many and needs the "I understand" tick', async ({ page }) => {
    const api = await signedInClient(A.email, A.password);
    const title = `LF35 enrolled ${Date.now()}`;
    const courseId = await makeCourse(api, title);
    const plainId = await memberId(api, fx.users.plain.email);
    await ok(await api.post('/api/v1/admin/enrolments', { data: { course_id: courseId, targets: { user_ids: [plainId] }, notify_in_app: false } }));
    await api.dispose();

    await signIn(page, A.email, A.password);
    const dialog = await openDelete(page, title);
    await expect(dialog).toContainText('1 learner has this course in My Courses and will lose it.');
    await dialog.getByLabel('Type delete to confirm').fill('delete');
    const confirm = dialog.getByRole('button', { name: 'Delete course' });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel('I understand').check();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(page.getByText('Course deleted')).toBeVisible();
    await expect(page.locator('tr', { hasText: title })).toHaveCount(0);
  });

  test('an instructor sees no Delete and no Deleted tab', async ({ page }) => {
    const api = await signedInClient(A.email, A.password);
    const stamp = Date.now();
    const email = `lf35.instructor.${stamp}@e2eco.test`;
    const password = 'Instructor@12345';
    await ok(await api.post('/api/v1/users', { data: { email, name: 'LF35 Instructor', roles: ['learner', 'instructor'], password, mustChangePassword: false } }));
    const title = `LF35 instructor ${stamp}`;
    const courseId = await makeCourse(api, title);
    const instructorId = await memberId(api, email);
    await ok(await api.post(`/api/v1/admin/courses/${courseId}/collaborators`, { data: { user_id: instructorId } }));
    await api.dispose();

    await signIn(page, email, password);
    await page.goto(adminUrl('/courses'));
    const row = page.locator('tr', { hasText: title });
    await row.getByRole('button', { name: 'Row actions' }).click();
    await expect(row.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    await expect(row.getByRole('menuitem', { name: 'Delete' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Deleted', exact: true })).toHaveCount(0);
  });
});
