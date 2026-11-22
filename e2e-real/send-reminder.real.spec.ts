// e2e-real/send-reminder.real.spec.ts: LF17, "Send reminder" on an enrolment really reaches the learner.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient, testCategoryId } from './fixtures';

test('an admin sends a reminder: the learner gets a "Course reminder" notice and the action waits a day', async ({ page }) => {
  const A = fx.users.admin;
  const L = fx.users.plain;
  const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };

  // A published one-lesson course assigned to the plain learner.
  const admin = await signedInClient(A.email, A.password);
  const title = `LF17 reminder ${Date.now()}`;
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await admin.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/publish`));
  const plainId = await memberId(admin, L.email);
  const assigned = await ok(await admin.post('/api/v1/admin/enrolments', { data: { course_id: course['id'], targets: { user_ids: [plainId] }, notify_in_app: false } }));
  const enrolmentId = (assigned['created_enrolment_ids'] as string[])[0];
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course['id']}/enrolments/${enrolmentId}`));

  const action = page.getByTestId('send-reminder');
  await expect(action).toContainText('In-app notification');
  await expect(action.locator('app-help-tip')).toHaveCount(1);

  const sent = page.waitForResponse((r) => r.url().includes(`/enrolments/${enrolmentId}/remind`));
  await action.locator('.action-item__sub').click();
  expect((await sent).status()).toBe(201);
  await expect(page.getByText('Reminder sent', { exact: true })).toBeVisible();
  await expect(action).toContainText(/Reminder sent \d{1,2} \w{3}, /);
  await expect(action).toHaveAttribute('aria-disabled', 'true');

  // A second click sends nothing.
  let calls = 0;
  page.on('request', (r) => { if (r.url().includes('/remind')) calls += 1; });
  await action.dispatchEvent('click'); // the row ignores the mouse when disabled; the code must refuse too
  await page.waitForTimeout(500);
  expect(calls).toBe(0);

  // The learner has exactly one "Course reminder" notice, linking to the course.
  const learner = await signedInClient(L.email, L.password);
  const list = await ok(await learner.get('/api/v1/learner/notifications?page_size=50'));
  const mine = (list['data'] as { event_key: string; title: string; action_url: string }[])
    .filter((n) => n.event_key === 'enrolment_reminder' && n.title === `Reminder: ${title}`);
  expect(mine).toHaveLength(1);
  expect(mine[0].action_url).toBe(`/courses/${enrolmentId}`);
  await learner.dispose();
});
