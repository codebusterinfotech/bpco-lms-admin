// e2e-real/error-real-reason.real.spec.ts — LF64: when an action fails, the admin sees the
// API's real reason once, not "Something went wrong." plus a second global toast. Real
// sign-in and real pages; each failing call is answered by the test with a 409 and a known
// reason (the API sends errors flat: { code, message }). The issuance report's one row is
// made up here too, since the e2e data has no certificates.
import { expect, Page, Route, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

/** API calls only (never the page address itself) whose path matches. */
const apiCall = (path: RegExp) => (url: URL) => url.pathname.startsWith('/api/v1/') && path.test(url.pathname);

/** Answers matching calls with a 409 carrying `reason`, the way the API sends errors. */
const failWith = (page: Page, method: string, path: RegExp, reason: string) =>
  page.route(apiCall(path), async (route: Route) => {
    if (route.request().method() !== method) return route.fallback();
    await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ statusCode: 409, code: 'LF64_CHECK', message: reason }) });
  });

const toasts = (page: Page) => page.locator('.p-toast-message');

/**
 * The screen's own toast (`summary`) carries the real reason, and it is the only toast:
 * counted once after a short pause, since a retrying count would wait for the global
 * toast to fade out and pass anyway.
 */
const expectOneToast = async (page: Page, summary: string, reason: string) => {
  await expect(toasts(page).filter({ hasText: summary })).toContainText(reason);
  await page.waitForTimeout(700);
  expect(await toasts(page).count()).toBe(1);
};

/** Closes the toasts of the previous step. */
const clearToasts = async (page: Page) => {
  for (const b of await page.locator('.p-toast-message button').all()) await b.click().catch(() => undefined);
  await expect(toasts(page)).toHaveCount(0);
};

/** A 1x1 PNG, built here (tests never read files from the laptop). */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test.describe('Errors show the real reason once (LF64)', () => {
  test('certificate template Save', async ({ page }) => {
    await signIn(page);
    await failWith(page, 'PATCH', /\/certificate-templates$/, 'LF64 template reason');
    await page.goto(adminUrl('/settings/certificates'));
    await page.locator('input[maxlength="120"]').first().fill(`Certificate ${Date.now()}`);
    await page.getByRole('button', { name: 'Save template' }).click();
    await expectOneToast(page, 'Save failed', 'LF64 template reason');
  });

  test('signatory Make default and Archive', async ({ page }) => {
    const api = await signedInClient(A.email, A.password);
    const name = `LF64 Signatory ${Date.now()}`;
    const created = await api.post('/api/v1/admin/certificate-signatories', { data: { full_name: name, designation: 'Checker' } });
    expect(created.ok()).toBe(true);
    const { id } = await created.json();
    try {
      await signIn(page);
      await failWith(page, 'PATCH', new RegExp(`/certificate-signatories/${id}$`), 'LF64 default reason');
      await failWith(page, 'DELETE', new RegExp(`/certificate-signatories/${id}$`), 'LF64 archive reason');
      await page.goto(adminUrl('/settings/certificates'));
      const options = page.getByRole('button', { name: `Options for ${name}` });

      await options.click();
      await page.getByRole('button', { name: 'Make default' }).click();
      await expectOneToast(page, 'Failed', 'LF64 default reason');
      await clearToasts(page);

      await options.click();
      await page.getByRole('button', { name: 'Archive', exact: true }).click();
      await page.locator('.p-confirmdialog').getByRole('button', { name: 'Archive' }).click();
      await expectOneToast(page, 'Cannot archive', 'LF64 archive reason');
    } finally {
      await api.delete(`/api/v1/admin/certificate-signatories/${id}`);
      await api.dispose();
    }
  });

  test('certificate Revoke', async ({ page }) => {
    const row = {
      id: '00000000-0000-4000-8000-000000000064', certificate_id_text: 'ELV-LF64-0001',
      learner: { id: '00000000-0000-4000-8000-000000000065', full_name: 'Lf Sixtyfour', email: 'lf64@e2eco.test', avatar_url: null },
      department_name: null, course: { id: '00000000-0000-4000-8000-000000000066', title: 'LF64 course' },
      issued_at: '2026-11-01T10:00:00Z', expires_at: null, expires_soon: false, status: 'active',
      signatory_name: null, reissue_count: 0, verification_url: 'https://example.test/v', download_available: false,
    };
    await signIn(page);
    await page.route(apiCall(/\/reports\/certificate-issuance$/), async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [row], total: 1, page: 1, page_size: 25, scope: 'all' }) });
    });
    await failWith(page, 'POST', /\/certificates\/ELV-LF64-0001\/revoke$/, 'LF64 revoke reason');
    await page.goto(adminUrl('/reports/certificate-issuance'));
    await page.locator('.actions-btn').first().click();
    await page.locator('.row-menu').getByRole('button', { name: 'Revoke' }).click();
    await page.locator('textarea').fill('Checking the error message');
    await page.locator('.btn-danger').last().click();
    await expectOneToast(page, 'Revoke failed', 'LF64 revoke reason');
  });

  test('settings: video retention days (inline), the two switches and the logo', async ({ page }) => {
    await signIn(page);
    await page.goto(adminUrl('/settings'));
    await failWith(page, 'PATCH', /\/admin\/tenant-settings$/, 'LF64 settings reason');
    await failWith(page, 'POST', /\/admin\/tenant-settings\/logo$/, 'LF64 logo reason');

    const days = page.getByLabel('Keep files of deleted content for, in days');
    await days.fill('45');
    await days.press('Tab');
    // Inline under the field, and no toast at all.
    await expect(page.locator('.setting-error')).toHaveText('LF64 settings reason');
    await page.waitForTimeout(700);
    expect(await toasts(page).count()).toBe(0);

    await page.locator('#require-admin-2fa').click({ force: true });
    await expectOneToast(page, 'Save failed', 'LF64 settings reason');
    await clearToasts(page);

    await page.locator('label.setting-row', { hasText: 'Allow deleting lessons' }).locator('input').click({ force: true });
    await expectOneToast(page, 'Save failed', 'LF64 settings reason');
    await clearToasts(page);

    await page.locator('input[type="file"][accept="image/png,image/svg+xml"]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await expectOneToast(page, 'Upload failed', 'LF64 logo reason');
  });
});
