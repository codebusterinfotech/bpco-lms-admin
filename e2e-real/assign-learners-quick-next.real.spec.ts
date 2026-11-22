// e2e-real/assign-learners-quick-next.real.spec.ts: LF55. Pressing "Next: due date" straight after
// picking a learner (before "Resolves to … learners" has come back) must not show "0 learners" on
// step 2: the count shows while it is worked out, then the right number, also after a due date is set.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('LF55 a quick Next shows the right learner count on step 2, never "0 learners"', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const ok = async (res: Awaited<ReturnType<typeof api.post>>) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF55 quick next ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'L', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson.id}/text`, { data: { content_html: '<p>Text.</p>' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${course.id}`, {
    data: { full_description: '<p>About.</p>', cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' },
  }));
  await ok(await api.post(`/api/v1/admin/courses/${course.id}/publish`));
  await api.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.locator('.tab', { hasText: 'Enrolments' }).click();
  await page.getByRole('button', { name: /Assign learners/ }).first().click();
  const modal = page.getByRole('dialog', { name: 'Assign learners' });

  // Record every text the step 2 pill shows, from the moment it appears.
  await page.evaluate(() => {
    (window as unknown as { pillTexts: string[] }).pillTexts = [];
    new MutationObserver(() => {
      const t = document.querySelector('.count-pill')?.textContent?.trim();
      const seen = (window as unknown as { pillTexts: string[] }).pillTexts;
      if (t && seen[seen.length - 1] !== t) seen.push(t);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });

  await modal.getByPlaceholder('Search…').fill(fx.users.plain.email);
  await modal.locator('.picker-row').first().click();
  await modal.getByRole('button', { name: /Next: due date/ }).click(); // straight away

  await expect(modal.locator('.count-pill')).toHaveText('1 learner');
  await modal.locator('.due-card', { hasText: 'Specific date' }).locator('input[type=radio]').check();
  await modal.locator('input[type=date]').fill('2030-01-15');
  await expect(modal.locator('.count-pill')).toHaveText('1 learner');
  await expect(modal.locator('.preview-strip')).toContainText('1 learner due on 15 Jan 2030.');

  const seen = await page.evaluate(() => (window as unknown as { pillTexts: string[] }).pillTexts);
  expect(seen).not.toContain('0 learners');
});
