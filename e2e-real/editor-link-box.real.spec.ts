// e2e-real/editor-link-box.real.spec.ts: LF46 (user 2026-11-08). The Link box in the course Full
// description and the text lesson editor opens empty (not filled with the selected word), refuses
// text that is not a web address, adds https:// to a plain domain, and stays inside the editor.
import { Locator, Page, expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

/** Selects the first occurrence of a word inside an editor. */
async function selectWord(editor: Locator, word: string) {
  await editor.click();
  await editor.evaluate((el, w) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = walker.nextNode())) {
      const t = n as Text;
      const i = t.data.indexOf(w);
      if (i >= 0) {
        const r = document.createRange();
        r.setStart(t, i);
        r.setEnd(t, i + w.length);
        const s = getSelection()!;
        s.removeAllRanges();
        s.addRange(r);
        return;
      }
    }
  }, word);
  await editor.page().waitForTimeout(200);
}

async function signIn(page: Page) {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
}

test('LF46 Link box: empty, checks the address, adds https://, stays inside the editor', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const ok = async (res: Awaited<ReturnType<typeof api.post>>) => {
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF46 link ${Date.now()}`, short_description: 'Short' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${course.id}`, { data: { full_description: '<p>For the full policy, click here.</p>' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Module' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Text lesson', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson.id}/text`, { data: { content_html: '<p>Read the guide here.</p>' } }));

  await signIn(page);
  await page.goto(adminUrl(`/courses/${course.id}`));

  // Full description.
  const field = page.getByTestId('full-description');
  const desc = field.locator('.ql-editor');
  await selectWord(desc, 'here');
  await field.locator('.ql-link').click();
  const box = field.locator('.ql-tooltip input[type=text]');
  await expect(box).toHaveValue('');
  await expect(box).toHaveAttribute('placeholder', 'https://example.com');

  await box.press('Enter');
  await expect(field.locator('.ql-tooltip')).toContainText('Enter a web address, like https://example.com');
  await expect(desc.locator('a')).toHaveCount(0);

  await box.fill('google.com');
  await box.press('Enter');
  await expect(desc.locator('a', { hasText: 'here' })).toHaveAttribute('href', 'https://google.com');
  await desc.blur();
  await expect.poll(async () => (await ok(await api.get(`/api/v1/admin/courses/${course.id}`))).full_description, { timeout: 10_000 })
    .toContain('href="https://google.com"');

  // Text lesson editor.
  await page.getByText('Text lesson', { exact: true }).first().click();
  const card = page.locator('.rte-quill');
  const led = card.locator('.ql-editor', { hasText: 'Read the guide here.' });
  await selectWord(led, 'here');
  await card.locator('.ql-toolbar .ql-link').click();
  const lbox = card.locator('.ql-tooltip input[type=text]');
  await expect(lbox).toHaveValue('');
  const tip = (await card.locator('.ql-tooltip').boundingBox())!;
  const ed = (await card.locator('.ql-container').boundingBox())!;
  expect(tip.x, 'link box is cut off on the left').toBeGreaterThanOrEqual(ed.x - 0.5);
  await lbox.fill('https://elevityhub.com/guide');
  await lbox.press('Enter');
  await expect(led.locator('a', { hasText: 'here' })).toHaveAttribute('href', 'https://elevityhub.com/guide');
});
