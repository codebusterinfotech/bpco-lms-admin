// e2e-real/branding-ui.real.spec.ts — two admin fixes from the prod test (user 2026-10-29):
//  1. Settings → Tenant logo shows "Uploading…" with a spinner from the moment a file is picked.
//  2. Certificates → Signatories: the row options (⋯) button is dark and outlined, not faint grey.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const A = fx.users.admin;

// 1×1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

test.describe('Admin branding UI', () => {
  test('logo upload shows a loader until the upload finishes', async ({ page }) => {
    await signIn(page);
    // Hold the upload for a moment so the in-progress state is visible.
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route('**/api/v1/admin/tenant-settings/logo', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await held;
      await route.continue();
    });

    await page.goto(adminUrl('/settings'));
    await expect(page).toHaveTitle('General settings · ElevityHub Admin'); // LF57
    await page.locator('input[type="file"][accept="image/png,image/svg+xml"]').setInputFiles({
      name: 'logo.png',
      mimeType: 'image/png',
      buffer: PNG,
    });

    await expect(page.getByTestId('logo-upload-btn')).toHaveText(/Uploading…/);
    await expect(page.getByTestId('logo-uploading')).toBeVisible();

    release();
    await expect(page.getByText('Logo updated')).toBeVisible();
    await expect(page.getByTestId('logo-uploading')).toHaveCount(0);
    await expect(page.getByTestId('logo-upload-btn')).toHaveText(/Replace logo/);
  });

  test('signatory options button is dark and outlined', async ({ page }) => {
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    const name = `Opt Test ${Date.now()}`;
    // OP222: the Signatories section's own button; a waiting-certificates banner can show another.
    await page.locator('.sig-section').getByRole('button', { name: 'Add signatory' }).click();
    await page.getByPlaceholder('e.g. Ananya Rao').fill(name);
    await page.getByPlaceholder('e.g. Chief Learning Officer').fill('Director');
    await page.locator('.modal').getByRole('button', { name: 'Add signatory' }).click();

    const btn = page.getByRole('button', { name: `Options for ${name}` });
    await expect(btn).toBeVisible();
    await expect(btn).toHaveCSS('color', 'rgb(51, 65, 85)');
    await expect(btn).toHaveCSS('border-top-color', 'rgb(203, 213, 225)');
    await expect(btn).toHaveCSS('border-top-width', '1px');
  });
});
