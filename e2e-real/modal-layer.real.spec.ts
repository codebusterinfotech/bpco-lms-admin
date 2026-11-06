// e2e-real/modal-layer.real.spec.ts: LF24 (user 2026-11-07), found while testing the certificate link.
// 1) Pop-ups opened from a page cover the whole screen, sidebar included (they used to slide under it).
// 2) The sidebar collapse button still sits on top and works.
// 3) A certificate preview that is not ready shows a message and "Try again", not a broken image.
import { Page, expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const CERT = 'ELV-LF24-0002';
const row = {
  id: '00000000-0000-4000-8000-000000000025', certificate_id_text: CERT,
  learner: { id: 'u1', full_name: 'Asha Learner', email: 'asha@e2eco.test', avatar_url: null },
  department_name: null, course: { id: 'c1', title: 'Fire safety' },
  issued_at: '2025-01-10T10:00:00Z', expires_at: null, expires_soon: false, status: 'active',
  signatory_name: 'Admin', reissue_count: 0, verification_url: 'https://example.com/verify', download_available: true,
};
// A 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const signIn = async (page: Page) => {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};

test.use({ viewport: { width: 1280, height: 720 } });

test('the certificate preview covers the sidebar, and a preview not ready yet shows a message with Try again', async ({ page }) => {
  let ready = false;
  await page.route('**/api/v1/admin/reports/certificate-issuance?*', (route) =>
    route.fulfill({ json: { data: [row], total: 1, page: 1, page_size: 50, scope: 'tenant' } }));
  await page.route(`**/certificates/${CERT}/preview.png*`, (route) =>
    ready
      ? route.fulfill({ status: 200, contentType: 'image/png', body: PNG })
      : route.fulfill({ status: 202, json: { status: 'generating', retry_after_ms: 5000 } }));
  await signIn(page);
  await page.goto(adminUrl(`/reports/certificate-issuance?cert=${CERT}`));
  await expect(page.locator('.modal__title', { hasText: 'Certificate preview' })).toBeVisible();

  // Over the sidebar, the top element is the pop-up's backdrop, not the sidebar.
  const topInSidebar = await page.evaluate(() => {
    const el = document.elementFromPoint(100, 400);
    return el?.closest('.backdrop') ? 'backdrop' : el?.closest('aside, nav, .sidebar') ? 'sidebar' : el?.className ?? 'none';
  });
  expect(topInSidebar).toBe('backdrop');
  // The pop-up's left edge is on screen and not under anything.
  const box = (await page.locator('.modal').first().boundingBox())!;
  const atEdge = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.modal'), [box.x + 8, box.y + 20]);
  expect(atEdge).toBe(true);

  // Not ready: a message and Try again, no broken image.
  const pending = page.getByTestId('preview-pending');
  await expect(pending).toContainText('Preview is being prepared');
  await expect(page.locator('.preview-frame img')).toHaveCount(0);
  ready = true;
  await pending.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.preview-frame img')).toBeVisible();
  await expect(pending).toHaveCount(0);
});

test('the sidebar collapse button is still on top and works', async ({ page }) => {
  await signIn(page);
  await page.goto(adminUrl('/'));
  const btn = page.getByRole('button', { name: 'Collapse sidebar' });
  const b = (await btn.boundingBox())!;
  const onTop = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.sidebar__collapse'), [b.x + b.width / 2, b.y + b.height / 2]);
  expect(onTop).toBe(true);
  await btn.click();
  await expect(page.locator('.admin-shell')).toHaveClass(/collapsed/);
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(page.locator('.admin-shell')).not.toHaveClass(/collapsed/);
});
