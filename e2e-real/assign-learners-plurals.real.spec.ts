// e2e-real/assign-learners-plurals.real.spec.ts: LF45 (user 2026-11-08). Counts in the Assign learners
// window read right for one: "1 learner", "Assign 1 learner", "1 module · 1 lesson", "1 day",
// "1 enrolment processed" (were "1 learners", "1 modules · 1 lessons", "1 days", "1 enrolments").
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('LF45 Assign learners counts read right for one learner, module, lesson and day', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const ok = async (res: Awaited<ReturnType<typeof api.post>>) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };

  // A published course with 1 module, 1 lesson and a 1-day default due date.
  const title = `LF45 plurals ${Date.now()}`;
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'L', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson.id}/text`, { data: { content_html: '<p>Text.</p>' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${course.id}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', default_due_date_offset_days: 1 },
  }));
  await ok(await api.post(`/api/v1/admin/courses/${course.id}/publish`));

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.locator('.tab', { hasText: 'Enrolments' }).click();
  await page.getByRole('button', { name: /Assign learners/ }).first().click();
  const modal = page.getByRole('dialog', { name: 'Assign learners' });

  // Step 1: one learner.
  await modal.getByPlaceholder('Search…').fill(fx.users.plain.email);
  await modal.locator('.picker-row').first().click();
  await expect(modal.locator('.resolved-strip__main')).toHaveText('Resolves to 1 unique learner');
  await modal.getByRole('button', { name: /Next: due date/ }).click();

  // Step 2: due date texts.
  await expect(modal.locator('.count-pill')).toHaveText('1 learner');
  await expect(modal.locator('.due-card', { hasText: 'Use course default' })).toContainText('Course default: 1 day from enrolment.');
  await modal.locator('.due-card', { hasText: 'Specific date' }).locator('input[type=radio]').check();
  await modal.locator('input[type=date]').fill('2030-01-15');
  await expect(modal.locator('.preview-strip')).toContainText('1 learner due on 15 Jan 2030.');
  await modal.locator('.due-card', { hasText: 'Relative to enrolment' }).locator('input[type=radio]').check();
  await modal.locator('.days-input').fill('1');
  await expect(modal.locator('.due-reveal').first()).toHaveText(/^\s*In\s+day from enrolment date\s*$/); // the 1 is in the input box
  await expect(modal.locator('.preview-strip')).toContainText('Each learner will have until 1 day after their enrolment date.');
  await modal.getByRole('button', { name: /Next: review/ }).click();

  // Step 3: summary and the button.
  // LF82: every course has a category now, shown after the counts.
  await expect(modal.locator('.summary-card__meta')).toHaveText(/^1 module · 1 lesson · \S/);
  await expect(modal.locator('.summary-card__value', { hasText: 'learner' })).toHaveText('1 learner');
  await expect(modal.locator('.summary-card__value', { hasText: 'from enrolment' })).toHaveText('1 day from enrolment');
  await modal.getByRole('button', { name: 'Assign 1 learner', exact: true }).click();

  // Step 4: success.
  await expect(modal.locator('.success-hero__title')).toHaveText('1 enrolment processed');
});
