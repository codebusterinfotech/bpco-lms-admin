// e2e-real/closed-access.real.spec.ts: SEC69 (batch 33, user 2026-11-26). Each course decides what a learner
// whose enrolment is cancelled or expired can still open. Course settings shows "After access ends" under
// Re-enrolment policy, default "Completed lessons only (recommended)", with a help tip; a change is saved
// at once and kept after a reload. The Validity period tip points to it.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const HELP =
  'What a learner can still open after their access ends: when their completion expires (see Validity period) or an admin cancels their enrolment. Progress never changes after access ends. Completed lessons only: they can look back at what they finished; other lessons show Access ended. All lessons: every lesson stays open to read. No lessons: they see the course outline only.';

test('SEC69 an admin sets what stays open after access ends, and reads why', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', {
    data: { category_id: await testCategoryId(api), title: `SEC69 access ${Date.now()}`, short_description: 'SEC69' },
  })).json();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.locator('.tab', { hasText: 'Settings' }).click();
  const select = page.getByRole('combobox', { name: 'After access ends' });
  await expect(select).toContainText('Completed lessons only (recommended)');

  // The tip closes on any scroll, so bring each "?" into view first, then hover it.
  for (const [name, text] of [['After access ends', HELP], ['Validity period', 'what they can still open is set in After access ends']]) {
    const tip = page.getByRole('button', { name: `Help: ${name}` });
    await tip.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await tip.hover();
    await expect(page.getByRole('tooltip')).toContainText(text);
    await page.mouse.move(0, 0);
  }

  // Pick "No lessons": saved at once, and shown again after a reload.
  const saved = page.waitForResponse((r) => r.url().includes(`/admin/courses/${course.id}`) && r.request().method() === 'PATCH');
  await select.click();
  await page.getByRole('option', { name: 'No lessons' }).click();
  expect((await saved).ok()).toBe(true);
  expect((await (await api.get(`/api/v1/admin/courses/${course.id}`)).json()).closed_access).toBe('none');

  await page.reload();
  await page.locator('.tab', { hasText: 'Settings' }).click();
  await expect(page.getByRole('combobox', { name: 'After access ends' })).toContainText('No lessons');
});
