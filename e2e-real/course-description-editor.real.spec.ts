// e2e-real/course-description-editor.real.spec.ts: LF19, the course Full description really formats (bold, italic, underline, link).
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('Full description: bold and a link are saved as formatting, with a help tip and no dead buttons', async ({ page }) => {
  const A = fx.users.admin;
  const admin = await signedInClient(A.email, A.password);
  const created = await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `LF19 description ${Date.now()}`, short_description: 'Short' } });
  expect(created.ok()).toBeTruthy();
  const courseId = (await created.json())['id'] as string;

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.basics-row').click();

  const field = page.getByTestId('full-description');
  await expect(field.locator('app-help-tip')).toHaveCount(1);
  // Only the four real tools.
  await expect(field.locator('.ql-toolbar button')).toHaveCount(4);
  await expect(field.locator('.ql-bold, .ql-italic, .ql-underline, .ql-link')).toHaveCount(4);

  const editor = field.locator('.ql-editor');
  await editor.click();
  await page.keyboard.type('Learn ');
  await page.keyboard.press('Control+b');
  await page.keyboard.type('safety');
  await page.keyboard.press('Control+b');
  await page.keyboard.type(' basics. Read more');
  // Select "more" and link it.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  await field.locator('.ql-link').click();
  const linkInput = field.locator('.ql-tooltip input[type=text]');
  await linkInput.fill('https://example.com/guide');
  await linkInput.press('Enter');

  // The link box takes focus out of the editor, so the link must still be saved without another blur.
  const saved = async () => ((await (await admin.get(`/api/v1/admin/courses/${courseId}`)).json())['full_description'] ?? '') as string;
  await expect.poll(saved, { timeout: 5000 }).toMatch(/<a href="https:\/\/example\.com\/guide"[^>]*>more<\/a>/);
  expect(await saved()).toContain('<strong>safety</strong>');
  // Normal spaces, so the text wraps on the learner page (Quill 2 writes &nbsp;).
  expect(await saved()).toContain('Learn <strong>');
  expect(await saved()).not.toMatch(/&nbsp;| /);

  // Leaving the editor without changes sends no extra save.
  let patches = 0;
  page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().endsWith(`/admin/courses/${courseId}`)) patches += 1; });
  await field.locator('.ql-editor').click();
  await page.locator('input.input').first().click();
  await page.waitForTimeout(1200);
  expect(patches).toBe(0);
  await admin.dispose();
});
