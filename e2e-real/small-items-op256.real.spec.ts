// e2e-real/small-items-op256.real.spec.ts: OP256, OP257 (user OK 2026-12-17).
// - OP256: a person link that does not exist shows only the page's own "not found" card,
//   never also the red "Not found" toast (admin and manager).
// - OP257: the app's confirm boxes show their destructive button in red, not the navy of
//   every other button (checked on Assign learners "Discard your selection?").
import { expect, test, type Page } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const PW = 'Member@12345';
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const MISSING = '00000000-0000-4000-8000-000000000000';
const RED = 'rgb(220, 38, 38)'; // --color-danger-strong (#DC2626)
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const signIn = async (page: Page, email = A.email, password = A.password) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};
/**
 * Opens the link and watches for 3 s from the start: the card shows and no toast ever appears.
 * (Checking only at the end missed the toast in the first try, so every 200 ms is looked at.)
 */
const cardOnlyNoToast = async (page: Page, path: string, title: string) => {
  await page.goto(adminUrl(path));
  const toasts = new Set<string>();
  for (let i = 0; i < 15; i++) {
    for (const t of await page.locator('.p-toast-message').allInnerTexts()) toasts.add(t.replace(/\s+/g, ' ').trim());
    await page.waitForTimeout(200);
  }
  await expect(page.locator('.not-found .not-found__title')).toHaveText(title);
  expect([...toasts]).toEqual([]);
};

test('OP256-01 admin: a person link that does not exist shows "Person not found" and no toast', async ({ page }) => {
  await signIn(page);
  await cardOnlyNoToast(page, `/users/${MISSING}`, 'Person not found');
});

test('OP256-02 manager: the same link shows "Member not found" and no toast', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const email = `op256.manager.${Date.now()}@e2eco.test`;
  await ok(await api.post('/api/v1/users', { data: { email, name: 'OP256 Manager', roles: ['manager'], password: PW, mustChangePassword: false } }));
  await api.dispose();
  await signIn(page, email, PW);
  await cardOnlyNoToast(page, `/users/${MISSING}`, 'Member not found');
});

test('OP257-01 a confirm box shows its destructive button in red (Assign learners "Discard")', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `OP257 ${Date.now()}`, short_description: 'Short' } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${course['id']}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${course['id']}`, { data: { cover_image_url: GIF } }));
  await ok(await api.post(`/api/v1/admin/courses/${course['id']}/publish`));
  await api.dispose();

  await signIn(page);
  await page.goto(adminUrl(`/courses/${course['id']}`));
  await page.locator('.tab', { hasText: 'Enrolments' }).click();
  await page.getByRole('button', { name: /Assign learners/ }).first().click();
  const modal = page.getByRole('dialog', { name: 'Assign learners' });
  await modal.getByPlaceholder('Search…').fill(fx.users.plain.email);
  await modal.locator('.picker-row', { hasText: fx.users.plain.email }).click();
  await modal.getByRole('button', { name: 'Cancel' }).click();

  const box = page.locator('.p-confirmdialog');
  await expect(box).toContainText('Discard your selection?');
  const discard = box.getByRole('button', { name: 'Discard' });
  await expect(discard).toHaveCSS('background-color', RED);
  // The other button keeps its own look (a text button, not red).
  await expect(box.getByRole('button', { name: 'Keep selecting' })).not.toHaveCSS('background-color', RED);
});
