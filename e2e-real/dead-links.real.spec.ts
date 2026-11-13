// e2e-real/dead-links.real.spec.ts: LF24, links that used to land on pages that do not exist.
// Real sign-in and pages; the dashboard summary is the real one with one billing alert and one
// certificate event added, and the certificate report answer is faked (issuing a real certificate
// needs a whole course run; the API side is covered by elevity-hub-api tests).
import { Page, Route, expect, test } from '@playwright/test';
import { adminUrl, fx } from './fixtures';

const CERT = 'ELV-LF24-0001';
const row = {
  id: '00000000-0000-4000-8000-000000000024', certificate_id_text: CERT,
  learner: { id: 'u1', full_name: 'Asha Learner', email: 'asha@e2eco.test', avatar_url: null },
  department_name: null, course: { id: 'c1', title: 'Fire safety' },
  issued_at: '2025-01-10T10:00:00Z', expires_at: null, expires_soon: false, status: 'active',
  signatory_name: 'Admin', reissue_count: 0, verification_url: 'https://example.com/verify', download_available: true,
};

const signIn = async (page: Page) => {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};

/** The real summary, plus a storage row that opens billing (LF49 "Waiting for you") and a certificate event. */
const withAlertAndCertEvent = async (route: Route) => {
  const res = await route.fetch();
  const body = await res.json();
  body.waiting = [{ type: 'storage_quota_warning', severity: 'warning', count: 85, oldest_at: null, ratio: 0.85, action_label: 'Upgrade plan', action_kind: 'billing', action_route: null }];
  body.activity_feed = [{ id: 'ci:1', type: 'certificate_issued', occurred_at: new Date().toISOString(), actor_display_name: 'Asha Learner', subject_title: 'Fire safety', reference_id: CERT }];
  await route.fulfill({ response: res, json: body });
};

test.describe('LF24 links go to real places', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/admin/dashboard/summary', withAlertAndCertEvent);
    await signIn(page);
  });

  test('dashboard storage row opens the billing portal link, not a missing page', async ({ page }) => {
    await page.goto(adminUrl('/'));
    const action = page.locator('[data-type="storage_quota_warning"] a', { hasText: 'Upgrade plan' });
    await expect(action).toBeVisible();
    await expect(action).toHaveAttribute('href', /^https?:\/\//);
    await expect(action).not.toHaveAttribute('href', /settings\/billing/);
  });

  test('a certificate in the Activity feed opens the report with that certificate shown', async ({ page }) => {
    const queries: string[] = [];
    await page.route('**/api/v1/admin/reports/certificate-issuance?*', (route) => {
      queries.push(route.request().url());
      return route.fulfill({ json: { data: [row], total: 1, page: 1, page_size: 50, scope: 'tenant' } });
    });
    await page.goto(adminUrl('/activity'));
    await page.getByText('Asha Learner earned a certificate for Fire safety').click();
    await expect(page).toHaveURL(new RegExp(`/reports/certificate-issuance\\?cert=${CERT}`));
    await expect(page.getByText('Certificate preview')).toBeVisible();
    const last = new URL(queries.at(-1)!);
    expect(last.searchParams.get('search')).toBe(CERT);
    expect(last.searchParams.get('date_from')).toBeNull(); // all time, so older certificates are found
  });

  test('the dashboard feed links the same way', async ({ page }) => {
    await page.route('**/api/v1/admin/reports/certificate-issuance?*', (route) =>
      route.fulfill({ json: { data: [row], total: 1, page: 1, page_size: 50, scope: 'tenant' } }));
    await page.goto(adminUrl('/'));
    await page.getByText('Asha Learner earned a certificate for Fire safety').click();
    await expect(page).toHaveURL(new RegExp(`/reports/certificate-issuance\\?cert=${CERT}`));
  });

  test('"Certificates expiring" opens the report filtered to expiring soon, all time', async ({ page }) => {
    const queries: string[] = [];
    await page.route('**/api/v1/admin/reports/certificate-issuance?*', (route) => {
      queries.push(route.request().url());
      return route.fulfill({ json: { data: [], total: 0, page: 1, page_size: 50, scope: 'tenant' } });
    });
    await page.goto(adminUrl('/reports/certificate-issuance?status=expiring_soon'));
    await expect.poll(() => queries.length).toBeGreaterThan(0);
    const first = new URL(queries[0]);
    expect(first.searchParams.get('status')).toBe('expiring_soon');
    expect(first.searchParams.get('date_from')).toBeNull();
  });
});
