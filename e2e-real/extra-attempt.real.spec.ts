// e2e-real/extra-attempt.real.spec.ts: OP160 (user 3a), "Give one more attempt" on an enrolment
// really gives the learner one more attempt they can start at once.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, memberId, signedInClient, testCategoryId } from './fixtures';

test('OP160-01 a learner out of attempts gets one more: the row, the confirm, the toast, and the learner can start at once', async ({ page }) => {
  const A = fx.users.admin;
  const L = fx.users.plain;
  const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };

  // A published one-quiz course: 1 attempt, a 5-hour wait, 100% to pass; assigned to the plain learner.
  const admin = await signedInClient(A.email, A.password);
  const title = `OP160 extra attempt ${Date.now()}`;
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Final check', content_type: 'quiz' } }));
  const quiz = (await ok(await admin.get(`/api/v1/admin/lessons/${lesson['id']}/quiz`))) as unknown as { id: string };
  await ok(await admin.patch(`/api/v1/admin/quizzes/${quiz.id}`, { data: { max_attempts: 1, cooldown_hours: 5, pass_mark_percent: 100 } }));
  await ok(await admin.post(`/api/v1/admin/quizzes/${quiz.id}/questions`, {
    data: { question_type: 'single_choice', question_text: 'Pick A', options: [{ option_text: 'A', is_correct: true }, { option_text: 'B' }] },
  }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/publish`));
  const plainId = await memberId(admin, L.email);
  const assigned = await ok(await admin.post('/api/v1/admin/enrolments', { data: { course_id: course['id'], targets: { user_ids: [plainId] }, notify_in_app: false } }));
  const enrolmentId = (assigned['created_enrolment_ids'] as string[])[0];
  await admin.dispose();

  // The learner fails their only attempt.
  const learner = await signedInClient(L.email, L.password);
  const started = await ok(await learner.post(`/api/v1/learner/quizzes/${quiz.id}/attempts`));
  const q = (started['questions'] as { id: string; options: { id: string; option_text: string }[] }[])[0];
  const wrong = q.options.find((o) => o.option_text === 'B')!.id;
  const attemptId = (started['attempt'] as { id: string }).id;
  const saved = await learner.patch(`/api/v1/learner/attempts/${attemptId}/answers`, { data: { answers: [{ question_id: q.id, selected_option_ids: [wrong] }] } });
  expect(saved.ok()).toBe(true); // no body
  await ok(await learner.post(`/api/v1/learner/attempts/${attemptId}/submit`));

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course['id']}/enrolments/${enrolmentId}`));

  const row = page.getByTestId('extra-attempt-row');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Final check');
  await expect(row).toContainText('Used their only attempt without passing.');
  await expect(row.locator('app-help-tip')).toHaveCount(1);

  // Cancel in the confirm sends nothing.
  let calls = 0;
  page.on('request', (r) => { if (r.url().includes('/extra-attempt')) calls += 1; });
  await row.getByTestId('give-extra-attempt').click();
  const dialog = page.getByRole('alertdialog', { name: 'Give one more attempt?' });
  await expect(dialog).toContainText('Give one more attempt?');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.waitForTimeout(300);
  expect(calls).toBe(0);

  // Confirm gives it; the row goes away once the learner has an attempt to use.
  await row.getByTestId('give-extra-attempt').click();
  const given = page.waitForResponse((r) => r.url().includes('/extra-attempt'));
  await dialog.getByRole('button', { name: 'Give one more attempt' }).click();
  expect((await given).status()).toBe(201);
  await expect(page.getByText('One more attempt given', { exact: true })).toBeVisible();
  await expect(row).toHaveCount(0);

  // The learner sees 2 attempts and no wait, and can start straight away.
  const lessonView = await ok(await learner.get(`/api/v1/learner/courses/${enrolmentId}/lessons/${lesson['id']}`));
  expect((lessonView['content'] as { quiz: Record<string, unknown> }).quiz).toMatchObject({ max_attempts: 2, retry_at: null });
  expect((await learner.post(`/api/v1/learner/quizzes/${quiz.id}/attempts`)).status()).toBe(201);
  await learner.dispose();

  // OP154: the attempt being taken now says "In progress", not "Failed".
  await page.reload();
  const rows = page.locator('.attempts-table tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1).locator('.attempt-result')).toHaveText('In progress');
  await expect(rows.nth(0).locator('.attempt-result')).toHaveText('Failed');
});
