// e2e-real/lesson-toolbar-pickers.real.spec.ts: LF47 (user 2026-11-08). The text lesson toolbar showed two
// "Normal" pickers, and the size list read "Normal, Normal, Normal, Normal". Now the style picker says
// "Paragraph", the size picker says "Normal size" with "Small, Normal size, Large, Huge", and each has a hint.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('LF47 text lesson toolbar: style and size pickers have their own names and hints', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const ok = async (res: Awaited<ReturnType<typeof api.post>>) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF47 toolbar ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Module' } }));
  await ok(await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Text lesson', content_type: 'text' } }));

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.getByText('Text lesson', { exact: true }).first().click();

  const toolbar = page.locator('.rte-quill .ql-toolbar');
  await toolbar.waitFor();
  /** The words Quill draws for a picker part (they are CSS ::before content). */
  const shown = (sel: string) =>
    toolbar.locator(sel).evaluateAll((els) => els.map((e) => getComputedStyle(e, '::before').content.replace(/^"|"$/g, '')));

  expect(await shown('.ql-header .ql-picker-label')).toEqual(['Paragraph']);
  expect((await shown('.ql-header .ql-picker-item')).at(-1)).toBe('Paragraph');
  expect(await shown('.ql-size .ql-picker-label')).toEqual(['Normal size']);
  expect(await shown('.ql-size .ql-picker-item')).toEqual(['Small', 'Normal size', 'Large', 'Huge']);

  await expect(toolbar.locator('.ql-picker.ql-header')).toHaveAttribute('title', 'Paragraph style');
  await expect(toolbar.locator('.ql-picker.ql-size')).toHaveAttribute('title', 'Text size');
});
