// e2e-real/link-button-label-op184.real.spec.ts: OP184 (batch 9, user 2026-12-06). The Link lesson's
// button label box is empty and shows the default "Open resource" as grey placeholder text, so typing
// gives exactly what the admin typed (before, the box already held "Open Resource" and typing added
// to it: "Open ResourceRead the fire policy"). A blank box saves the default, and a lesson saved with
// the default opens with an empty box again. The Link's own text box has its own name.
import { APIRequestContext, expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;

const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};
/** Leaves the box and waits for the Link save to finish. */
const blurAndSave = async (page: Page, lessonId: string) => {
  const saved = page.waitForResponse((r) => r.url().includes(`/lessons/${lessonId}/external-link`) && r.request().method() === 'PUT');
  await page.locator('.lesson-title-input').click(); // somewhere else on the page
  expect((await saved).ok()).toBe(true);
};

test('OP184 the Link button label box starts empty, saves exactly what is typed, and blank means "Open resource"', async ({ page }) => {
  const api: APIRequestContext = await signedInClient(A.email, A.password);
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP184 link ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Fire policy', content_type: 'external_link' } }));
  const lessonId = lesson['id'] as string;
  const label = async () => (await ok(await api.get(`/api/v1/admin/lessons/${lessonId}/external-link`)))['button_label'];

  await signIn(page);
  await page.goto(adminUrl(`/courses/${course['id']}`));
  await page.locator('.lesson-name', { hasText: 'Fire policy' }).first().click();

  const box = page.locator('#le-button-label-optional');
  await expect(box).toHaveValue('');
  await expect(box).toHaveAttribute('placeholder', 'Open resource');
  await expect(page.getByText('Up to 100 characters. Defaults to "Open resource" if blank.')).toBeVisible();
  // The Link's own text box is not a second "Short description shown to learners".
  await expect(page.getByLabel('Text on the link card (optional)')).toHaveAttribute('placeholder', 'A line or two about the link…');
  await expect(page.getByText('Shown on the link card, above the button. If empty, the lesson description is used.')).toBeVisible();

  await page.locator('#le-url').fill('https://example.com/fire-policy');
  await blurAndSave(page, lessonId);
  expect(await label()).toBe('Open resource');
  await expect(page.locator('.preview-btn')).toHaveText('Open resource');

  await box.click();
  await box.pressSequentially('Read the fire policy');
  await blurAndSave(page, lessonId);
  expect(await label()).toBe('Read the fire policy');
  await expect(page.locator('.preview-btn')).toHaveText('Read the fire policy');

  await box.fill('');
  await blurAndSave(page, lessonId);
  expect(await label()).toBe('Open resource');

  // A lesson saved with the default opens with an empty box again.
  await page.reload();
  await page.locator('.lesson-name', { hasText: 'Fire policy' }).first().click();
  await expect(box).toHaveValue('');
  await expect(page.locator('.preview-btn')).toHaveText('Open resource');
  await api.dispose();
});
