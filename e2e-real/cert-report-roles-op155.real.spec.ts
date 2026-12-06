// e2e-real/cert-report-roles-op155.real.spec.ts: OP155 (user 2a). On the Certificate issuance report,
// Preview and Download are for admins only (the API lets only admins and the learner open the file).
// A manager sees the row with Verify only, and the certificate ID does not open a preview. The report's
// one row is made up here, since the e2e data has no certificates (same as cert-row-menu-op120).
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const PASSWORD = 'Op155-Manager-1';
const row = {
  id: '00000000-0000-4000-8000-000000000155', certificate_id_text: 'ELV-OP155-0001',
  learner: { id: '00000000-0000-4000-8000-000000000156', full_name: 'Op One Fifty Five', email: 'op155@e2eco.test', avatar_url: null },
  department_name: null, course: { id: '00000000-0000-4000-8000-000000000157', title: 'OP155 course' },
  issued_at: '2026-11-01T10:00:00Z', expires_at: null, expires_soon: false, status: 'active',
  signatory_name: null, reissue_count: 0, verification_url: 'https://example.test/v', download_available: true,
};

test('OP155-02 a manager sees Verify only: no Preview, no Download, and the ID does not open a preview', async ({ page }) => {
  const email = `op155.manager.${Date.now()}@e2eco.test`;
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const add = await admin.post('/api/v1/users', {
    data: { email, name: 'OP155 Manager', roles: ['learner', 'manager'], password: PASSWORD, mustChangePassword: false },
  });
  if (!add.ok()) throw new Error(`${add.status()} ${await add.text()}`);
  await admin.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.route((u) => u.pathname.startsWith('/api/v1/') && /\/reports\/certificate-issuance$/.test(u.pathname), async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [row], total: 1, page: 1, page_size: 25, scope: 'team' }) });
  });
  await page.goto(adminUrl('/reports/certificate-issuance'));
  await expect(page.getByText('ELV-OP155-0001')).toBeVisible();

  await expect(page.getByRole('button', { name: 'ELV-OP155-0001' })).toHaveCount(0);
  await page.getByText('ELV-OP155-0001').click();
  await expect(page.locator('app-cert-preview-modal')).toHaveCount(0);

  // OP236: where the table is wider than its box (CI's Linux fonts), Playwright's own scroll into view,
  // made just before its click, reaches the page after the menu opened and the menu closes on scroll
  // (OP120). A person scrolls first, so: scroll the button into view and let that scroll land, then click.
  const actions = page.getByRole('button', { name: 'Certificate actions' });
  await actions.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  await actions.click();
  const menu = page.locator('.row-menu');
  await expect(menu.getByRole('button', { name: 'Verify' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Preview' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Download' })).toHaveCount(0);
  await expect(menu.getByRole('button', { name: 'Re-issue' })).toHaveCount(0);
});
