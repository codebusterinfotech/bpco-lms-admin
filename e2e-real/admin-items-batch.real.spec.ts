// e2e-real/admin-items-batch.real.spec.ts: admin items batch (user 2026-12-10).
// - OP241: the cover message shows "saved" in the success style and a wrong file in the error style
//   (was all amber).
// - OP242: the Courses row menu has no Duplicate or Preview (they only said "arrive in a later module").
// - OP249: on a short window the New course box keeps "Create & open builder" on screen and clickable.
// - OP250: Assign learners › Cancel with a person ticked asks in the app's own box, not the browser's.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

/** A one-lesson course; published when asked. */
async function makeCourse(label: string, publish = false) {
  const admin = await signedInClient(A.email, A.password);
  const title = `${label} ${Date.now()}`;
  const course = await ok(await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title, short_description: 'Short' } }));
  const mod = await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await admin.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await admin.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await admin.patch(`/api/v1/admin/courses/${course['id']}`, { data: { cover_image_url: GIF } }));
  if (publish) await ok(await admin.post(`/api/v1/admin/courses/${course['id']}/publish`));
  await admin.dispose();
  return { courseId: course['id'] as string, title };
}

async function signIn(page: Page) {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test('OP241 cover: "Cover saved." in the success style, a wrong file in the error style', async ({ page }) => {
  const { courseId } = await makeCourse('OP241 cover');
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.basics-row').click();
  const cover = page.locator('input[type="file"][accept="image/png,image/jpeg,image/webp"]').first();
  const info = page.locator('.cover-zone').locator('xpath=..').locator('.field-info');

  await cover.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
  await expect(info).toHaveText('Please choose a PNG, JPG, or WebP image.');
  await expect(info).toHaveClass(/field-info--error/);

  await cover.setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: PNG });
  await expect(info).toHaveText('Cover saved.');
  await expect(info).toHaveClass(/field-info--ok/);
  await expect(info).not.toHaveClass(/field-info--error/);
});

test('OP242 Courses row menu: Edit is there; no Duplicate or Preview', async ({ page }) => {
  const { title } = await makeCourse('OP242 menu');
  await signIn(page);
  await page.goto(adminUrl('/courses'));
  await page.locator('tr', { hasText: title }).getByRole('button', { name: 'Row actions' }).click();
  const menu = page.locator('.row-menu');
  await expect(menu.getByText('Edit', { exact: true })).toBeVisible();
  await expect(menu.getByText('Duplicate', { exact: true })).toHaveCount(0);
  await expect(menu.getByText('Preview', { exact: true })).toHaveCount(0);
});

test('OP249 New course box on a short window: "Create & open builder" stays on screen and takes a mouse click', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 523 });
  await signIn(page);
  await page.goto(adminUrl('/courses'));
  await page.getByRole('button', { name: 'New course' }).click();
  const create = page.getByRole('button', { name: 'Create & open builder' });
  await expect(create).toBeInViewport({ ratio: 1 });
  // The body scrolls; with the form filled in, the button takes a real mouse click (trial: nothing on top of it).
  await page.getByPlaceholder('e.g. Workplace Safety Fundamentals').fill(`OP249 short window ${Date.now()}`);
  await page.getByPlaceholder('One or two sentences describing what this course covers.').fill('Short');
  await page.locator('.modal p-select').click(); // below the fold: the body scrolls to it
  await page.locator('.p-select-option', { hasText: 'Test category' }).first().click();
  await expect(create).toBeEnabled();
  await expect(create).toBeInViewport({ ratio: 1 });
  await create.click({ trial: true });
});

test('OP250 Assign learners › Cancel with a person ticked asks in the app box; Keep selecting keeps it, Discard closes', async ({ page }) => {
  const { courseId } = await makeCourse('OP250 assign', true);
  let nativeDialog = false;
  page.on('dialog', async (d) => { nativeDialog = true; await d.dismiss(); });
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.tab', { hasText: 'Enrolments' }).click();
  await page.getByRole('button', { name: /Assign learners/ }).first().click();
  const modal = page.getByRole('dialog', { name: 'Assign learners' });
  await modal.getByPlaceholder('Search…').fill(fx.users.plain.email);
  const row = modal.locator('.picker-row', { hasText: fx.users.plain.email });
  await row.click();
  await expect(row).toHaveClass(/picker-row--selected/);

  const box = page.locator('.p-confirmdialog');
  await modal.getByRole('button', { name: 'Cancel' }).click();
  await expect(box).toContainText('Discard your selection?');
  await expect(box).toContainText('The people you ticked are not assigned yet. If you close now, your selection is lost.');
  await box.getByRole('button', { name: 'Keep selecting' }).click();
  await expect(box).toHaveCount(0);
  await expect(modal).toBeVisible();
  await expect(row).toHaveClass(/picker-row--selected/);

  await modal.getByRole('button', { name: 'Cancel' }).click();
  await box.getByRole('button', { name: 'Discard' }).click();
  await expect(modal).toHaveCount(0);
  expect(nativeDialog).toBe(false);
});
