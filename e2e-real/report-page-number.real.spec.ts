// e2e-real/report-page-number.real.spec.ts: LF39, the current page number in the Certificate
// Issuance report pager sits in the middle of its dark box (it sat in the top-left corner).
import { expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

test('LF39 the current page number is centred in its box', async ({ page }) => {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  // The pager shows only when there are rows; the test workspace has no certificates, so one row is supplied.
  await page.route('**/reports/certificate-issuance?*', (route) =>
    route.fulfill({
      json: {
        data: [{
          id: 'c1', certificate_id_text: 'CERT-E2E-2026-000001',
          learner: { id: 'u1', full_name: 'Plain Learner', email: 'plain@e2eco.test', avatar_url: null },
          department_name: null, course: { id: 'k1', title: 'LF39 course' },
          issued_at: new Date().toISOString(), expires_at: null, expires_soon: false, status: 'active',
          signatory_name: null, reissue_count: 0, verification_url: '/verify/CERT-E2E-2026-000001', download_available: false,
        }],
        total: 1, page: 1, page_size: 25, scope: 'tenant',
      },
    }),
  );
  await page.goto(adminUrl('/reports/certificate-issuance'));

  const box = page.locator('.page-btn--active').first();
  await expect(box).toBeVisible();
  const off = await box.evaluate((el) => {
    const b = el.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(el);
    const t = range.getBoundingClientRect();
    return { x: Math.abs(t.left + t.width / 2 - (b.left + b.width / 2)), y: Math.abs(t.top + t.height / 2 - (b.top + b.height / 2)) };
  });
  expect(off.x, 'page number is off-centre left/right').toBeLessThanOrEqual(1.5);
  expect(off.y, 'page number is off-centre up/down').toBeLessThanOrEqual(1.5);
});
