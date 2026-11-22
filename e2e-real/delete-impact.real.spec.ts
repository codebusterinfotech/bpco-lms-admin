// e2e-real/delete-impact.real.spec.ts: OP96, the builder's delete dialog shows what the API's
// impact check answers, before the admin confirms. The numbers themselves are checked in the API
// (delete-impact.e2e-spec.ts DI-01 to DI-07); here the real answer for a lesson nobody started,
// then three answers given to the page (blocked lesson, allowed with warnings, blocked module).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const impact = (over: Record<string, unknown>) => ({
  affected_learners: 0, affected_enrolments: 0, affected_certificates: 0, warning_message: '',
  learners_with_progress: 0, would_complete: 0, can_delete: true, blocked_reason: null, ...over,
});
const answerWith = (page: Page, body: Record<string, unknown>) =>
  page.route((url) => url.pathname.endsWith('/destructive-impact'), (route) => route.fulfill({ json: impact(body) }));

test('the delete dialog shows the impact and blocks a delete the API would refuse', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const stamp = Date.now();
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP96 ${stamp}`, short_description: 'OP96' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: `Mod ${stamp}` } })).json();
  await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: `Lesson ${stamp}`, content_type: 'text' } });

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course.id}`));

  const dialog = page.locator('.dmodal');
  const confirm = dialog.getByRole('button', { name: 'Delete lesson' });
  const openLessonDelete = async () => {
    await page.getByText(`Lesson ${stamp}`).first().click();
    await page.getByRole('button', { name: 'Delete lesson' }).last().click();
    await expect(dialog).toBeVisible();
  };
  const close = async () => {
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  };

  // Real answer: nobody started it, so it can be deleted and no learner line shows.
  await openLessonDelete();
  await expect(dialog.getByText('It is removed from the course and stops counting towards your storage at once.')).toBeVisible();
  await expect(confirm).toBeEnabled();
  await expect(dialog.getByText(/started or completed/)).toHaveCount(0);
  await expect(dialog.getByText('cleared for all learners')).toHaveCount(0); // the old, untrue line
  await close();

  // Learners started it and the workspace does not allow it: reason shown, Delete disabled.
  await answerWith(page, { blocked_reason: 'lesson_has_learner_progress', can_delete: false, learners_with_progress: 2 });
  await openLessonDelete();
  await expect(dialog.getByText("2 learners have started or completed this lesson, so it can't be deleted.", { exact: false })).toBeVisible();
  await expect(dialog.getByText('Allow deleting lessons that have learner progress')).toBeVisible();
  await expect(confirm).toBeDisabled();
  await close();
  await page.unrouteAll();

  // Allowed with progress: both warning lines, singular wording, Delete enabled.
  await answerWith(page, { learners_with_progress: 1, would_complete: 1 });
  await openLessonDelete();
  await expect(dialog.getByText('1 learner has', { exact: true })).toHaveCount(2);
  await expect(dialog.getByText('Their progress on it is kept but no longer counts', { exact: false })).toBeVisible();
  await expect(dialog.getByText('so they complete the course now and get their certificate if the course gives one', { exact: false })).toBeVisible();
  await expect(confirm).toBeEnabled();
  await close();
  await page.unrouteAll();

  // A module with learner progress: reason shown, Delete module disabled.
  await answerWith(page, { blocked_reason: 'module_has_learner_progress', can_delete: false, learners_with_progress: 3 });
  await page.getByText(`Mod ${stamp}`).first().click();
  await page.getByRole('button', { name: 'Delete module' }).click();
  await expect(dialog.getByText("3 learners have started or completed lessons in this module, so it can't be deleted. Delete its lessons one by one instead.")).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Delete module' })).toBeDisabled();
  await close();
});
