// e2e-real/archive-unarchive-op189.real.spec.ts: OP189 (DEC-218 Q9, batch 5 answers 2026-12-05).
// - Archive asks first (Courses list and Settings); Cancel changes nothing.
// - Unarchive asks first: a course published before is Published again, one archived as a draft is a Draft.
// - Settings on an archived course is read-only with the agreed note; Danger zone offers Unarchive.
// - Re-enrol is offered for a completed enrolment (with the note that the old completion and
//   certificate stay; it always starts fresh) and not at all on an archived course.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const L = fx.users.plain;
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

/** A one-lesson course; published unless asked not to. */
async function makeCourse(label: string, publish = true) {
  const admin = await signedInClient(A.email, A.password);
  const title = `${label} ${Date.now()}`;
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await admin.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, { data: { cover_image_url: GIF } }));
  if (publish) await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/publish`));
  await admin.dispose();
  return { courseId: course['id'] as string, lessonId: lesson['id'] as string, title };
}

/** The plain learner enrolled and finished the course (completed enrolment). */
async function completedEnrolment(courseId: string, lessonId: string) {
  const admin = await signedInClient(A.email, A.password);
  const assigned = await ok(await admin.post('/api/v1/admin/enrolments', { data: { course_id: courseId, targets: { user_ids: [await memberId(admin, L.email)] }, notify_in_app: false } }));
  const enrolmentId = (assigned['created_enrolment_ids'] as string[])[0];
  await admin.dispose();
  const learner = await signedInClient(L.email, L.password);
  await ok(await learner.patch(`/api/v1/learner/courses/${enrolmentId}/lessons/${lessonId}/position`, { data: { scrolled_to_bottom: true } }));
  await ok(await learner.post(`/api/v1/learner/courses/${enrolmentId}/lessons/${lessonId}/complete`));
  await learner.dispose();
  return enrolmentId;
}

async function status(courseId: string): Promise<string> {
  const admin = await signedInClient(A.email, A.password);
  const c = await ok(await admin.get(`/api/v1/admin/courses/${courseId}`));
  await admin.dispose();
  return c['status'] as string;
}

async function signIn(page: Page) {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

const dialog = (page: Page) => page.locator('.p-confirmdialog');

test('Courses list: Archive asks first, Cancel keeps it; Unarchive brings it back Published', async ({ page }) => {
  const { courseId, title } = await makeCourse('OP189 list');
  await signIn(page);
  await page.goto(adminUrl('/courses'));
  const row = page.locator('tr', { hasText: title });

  await row.getByRole('button', { name: 'Row actions' }).click();
  await page.locator('.row-menu').getByText('Archive', { exact: true }).click();
  await expect(dialog(page)).toContainText('Archive this course?');
  await expect(dialog(page)).toContainText("Archived courses can't be edited or assigned to new learners. Learners already enrolled keep their access and progress. You can unarchive it later.");
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  expect(await status(courseId)).toBe('published');

  await row.getByRole('button', { name: 'Row actions' }).click();
  await page.locator('.row-menu').getByText('Archive', { exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect.poll(() => status(courseId)).toBe('archived');

  await page.locator('tr', { hasText: title }).getByRole('button', { name: 'Row actions' }).click();
  await page.locator('.row-menu').getByText('Unarchive', { exact: true }).click();
  await expect(dialog(page)).toContainText('Unarchive this course?');
  await expect(dialog(page)).toContainText('The course becomes Published again. You can edit it and assign it to learners, and its re-enrolment setting starts working again.');
  await dialog(page).getByRole('button', { name: 'Unarchive', exact: true }).click();
  await expect.poll(() => status(courseId)).toBe('published');
});

test('Settings: an archived draft is read-only with the note; Unarchive brings it back as a Draft', async ({ page }) => {
  const { courseId } = await makeCourse('OP189 settings', false);
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.tab', { hasText: 'Settings' }).click();
  await page.locator('#set-danger').getByRole('button', { name: 'Archive', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect.poll(() => status(courseId)).toBe('archived');

  await page.reload();
  await page.locator('.tab', { hasText: 'Settings' }).click();
  await expect(page.getByTestId('settings-readonly')).toHaveText('This course is archived, so nothing in it can be changed. To make changes, unarchive it in Danger zone below.');
  await expect(page.locator('#cst-estimated-duration-in-minutes')).toBeDisabled();
  await expect(page.locator('#set-danger')).toContainText('Course is archived');
  await expect(page.locator('#set-danger')).toContainText('Think before you use these. Archiving stops new enrolments; you can unarchive later.');

  await page.locator('#set-danger').getByRole('button', { name: 'Unarchive', exact: true }).click();
  await expect(dialog(page)).toContainText('The course goes back to Draft. You can edit it and publish it when it is ready.');
  await dialog(page).getByRole('button', { name: 'Unarchive', exact: true }).click();
  await expect.poll(() => status(courseId)).toBe('draft');
});

test('Re-enrol: offered for a completed enrolment with the note; not offered on an archived course', async ({ page }) => {
  const { courseId, lessonId } = await makeCourse('OP189 reenrol');
  const enrolmentId = await completedEnrolment(courseId, lessonId);
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}/enrolments/${enrolmentId}`));
  await expect(page.locator('.lstatus')).toHaveText('Completed');
  const action = page.locator('.action-item', { hasText: 'Re-enrol' });
  await expect(action).toContainText('Available after completion, cancel or expiry');
  await expect(action).not.toHaveClass(/action-item--disabled/);
  await action.click();
  await expect(page.getByTestId('re-enrol-completed-note')).toHaveText('This learner already completed this course. Their completion and certificate stay as a record. The new enrolment starts fresh at 0%, so they do the course again.');
  // A completed enrolment always starts fresh: no "Previous progress" choice, and the re-enrol goes through.
  await expect(page.getByText('Previous progress', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Preserve completed lessons')).toHaveCount(0);
  // OP243: no choice is shown, so the note does not say "With either choice".
  await expect(page.locator('.warn-strip')).toHaveText('Quiz attempts and scores never copy across enrolments. The learner will need to retake quizzes for certificate eligibility. Timed unlocks (drip) count again from the re-enrol day.');
  const saved = page.waitForResponse((r) => r.url().includes(`/enrolments/${enrolmentId}/re-enrol`) && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Re-enrol learner' }).click();
  expect((await saved).status()).toBe(201);
  await expect(page.locator('.lstatus')).toHaveText('Active');

  const admin = await signedInClient(A.email, A.password);
  await ok(await admin.post(`/api/v1/admin/courses/${courseId}/archive`));
  await admin.dispose();
  await page.goto(adminUrl(`/courses/${courseId}/enrolments/${enrolmentId}`));
  await expect(page.locator('.lstatus')).toHaveText('Completed');
  await expect(page.locator('.action-item', { hasText: 'Re-enrol' })).toHaveCount(0);
});
