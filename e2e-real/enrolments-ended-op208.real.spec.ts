// e2e-real/enrolments-ended-op208.real.spec.ts
//
// OP208 (batch 8; wording agreed 2026-12-06): an ended course never counts down its due date. On the
// course's Enrolments tab, a cancelled learner's row shows the due date with "Access ended", no
// "in N days". OP235: this check moved here from the learner suite (its CS-06), because learner CI
// runs only the learner app. The rule itself is unit-tested in due-relative.spec.ts (DR-01).
// OP262 (user OK 2026-12-17): the enrolment detail page's header follows the same rule (ED-02).
import { expect, test } from '@playwright/test';
import { adminUrl, apiClient, fx, signedInClient, testCategoryId } from './fixtures';

const ok = async <T = Record<string, string>>(res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<T> }): Promise<T> => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

/** A published one-lesson course, assigned to the plain learner due in 10 days, then cancelled. */
async function cancelledCourse(): Promise<{ courseId: string; enrolmentId: string }> {
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const learner = await apiClient();
  try {
    await ok(await learner.post('/api/v1/auth/login', { data: { email: fx.users.plain.email, password: fx.users.plain.password } }));
    const me = await ok<{ id?: string; user?: { id: string } }>(await learner.get('/api/v1/me'));
    const plainId = (me.user?.id ?? me.id)!;
    const title = `OP208 ED-01 ${Date.now()}`;
    const c = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title, short_description: 'Short' } }));
    const courseId = c['id'];
    const mod = await ok(await admin.post(`/api/v1/admin/courses/${courseId}/modules`, { data: { title: 'M' } }));
    const les = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read me', content_type: 'text' } }));
    await ok(await admin.patch(`/api/v1/admin/lessons/${les['id']}/text`, { data: { content_html: '<p>Body.</p>' } }));
    await ok(await admin.patch(`/api/v1/admin/courses/${courseId}`, {
      data: { full_description: '<p>About this course.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
    }));
    await ok(await admin.post(`/api/v1/admin/courses/${courseId}/publish`));
    await ok(await admin.post('/api/v1/admin/enrolments', { data: { course_id: courseId, targets: { user_ids: [plainId] }, due_date_mode: 'relative', due_date_value: 10 } }));
    const mine = await ok<{ data?: { enrolment_id: string; course: { title: string } }[] }>(await learner.get(`/api/v1/learner/my-courses?page_size=50&search=${encodeURIComponent(title)}`));
    const enrolmentId = mine.data!.find((e) => e.course.title === title)!.enrolment_id;
    await ok(await admin.post(`/api/v1/admin/enrolments/${enrolmentId}/cancel`, { data: { reason: 'OP208 check' } }));
    return { courseId, enrolmentId };
  } finally {
    await learner.dispose();
    await admin.dispose();
  }
}

test('ED-01 a cancelled learner\'s Enrolments row shows the date with "Access ended", no countdown', async ({ page }) => {
  const { courseId } = await cancelledCourse();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.tab', { hasText: 'Enrolments' }).click();
  const cell = page.locator('.due-cell');
  await expect(cell).toHaveCount(1);
  await expect(cell.locator('.due-date')).not.toBeEmpty();
  await expect(cell.locator('.due-rel')).toHaveText('Access ended');
  await expect(cell).not.toContainText(/in \d+ days?/);
});

test('ED-02 a cancelled enrolment\'s detail page shows the due date with "Access ended", no countdown', async ({ page }) => {
  const { courseId, enrolmentId } = await cancelledCourse();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${courseId}/enrolments/${enrolmentId}`));
  const cell = page.locator('.snap-cell', { has: page.locator('.snap-label', { hasText: 'Due date' }) });
  await expect(cell.locator('.snap-value')).not.toHaveText('No due date');
  await expect(cell.locator('.snap-sub')).toHaveText('Access ended');
  await expect(cell).not.toContainText(/in \d+ days?/);
});
