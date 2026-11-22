// e2e-real/lesson-text-images.real.spec.ts: LF40, pictures in a text lesson are uploaded and
// kept: the image button uploads, a pasted data: picture is uploaded too, and after a reload
// both are still there and load. (They used to go in as data: and were dropped on save.)
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test('LF40 images added to a text lesson are uploaded, saved and shown again after a reload', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF40 images ${Date.now()}`, short_description: 'x' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'M' } })).json();
  await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Pictures', content_type: 'text' } })).json();
  await api.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  const open = async () => {
    await page.goto(adminUrl(`/courses/${course.id}`));
    await page.locator('.lesson-name', { hasText: 'Pictures' }).first().click();
    await expect(page.locator('.rte-quill .ql-editor')).toBeVisible();
  };
  await open();

  const editor = page.locator('.rte-quill .ql-editor');
  const imageBtn = page.locator('.rte-quill button.ql-image');
  await expect(imageBtn).toHaveAttribute('title', /Insert an image \(JPG, PNG, WebP or GIF, up to 10 MB\)/);

  // 1. The image button uploads the picture.
  await editor.click();
  await page.keyboard.type('Before the picture. ');
  const chooser = page.waitForEvent('filechooser');
  await imageBtn.click();
  await (await chooser).setFiles({ name: 'chart.png', mimeType: 'image/png', buffer: PNG });
  await expect(editor.locator('img')).toHaveCount(1, { timeout: 15_000 });
  await expect(editor.locator('img').first()).not.toHaveAttribute('src', /^data:/);

  // 2. A pasted picture inside copied HTML (data: address) is uploaded as well.
  await editor.click();
  await page.keyboard.press('End');
  await editor.evaluate((el, b64) => {
    const dt = new DataTransfer();
    dt.setData('text/html', `<p>Pasted <img src="data:image/png;base64,${b64}"></p>`);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, PNG.toString('base64'));
  await expect(editor.locator('img')).toHaveCount(2, { timeout: 15_000 });
  await expect(editor.locator('img[src^="data:"]')).toHaveCount(0);

  // Save happens on its own after an upload; leave the editor too, then reload.
  await page.locator('h1, .lesson-title, body').first().click({ position: { x: 5, y: 5 } });
  await page.waitForTimeout(1500);
  await open();
  const imgs = page.locator('.rte-quill .ql-editor img');
  await expect(imgs).toHaveCount(2);
  for (const i of [0, 1]) {
    await expect.poll(() => imgs.nth(i).evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 10_000 }).toBeGreaterThan(0);
  }
});
