// e2e-real/sidebar-settings.real.spec.ts: LF57 (user 2026-11-09).
// - Only one sidebar item is lit: "General" (/settings) no longer lights up on /settings/security
//   or /settings/certificates; Courses still lights up on a course's own pages.
// - The settings pages are named the same everywhere: sidebar General / Certificates /
//   Notifications / Security, breadcrumb "Settings / <page>", title = the page name.
// - Audit log is a record, not a setting: it sits under Reports.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const lit = (page: Page) => page.locator('a.nav-item.active');
const group = (page: Page, label: string) => page.locator('.nav-group', { has: page.locator('.nav-group-label', { hasText: label }) });

test('LF57 one sidebar item lit, settings named the same everywhere, Audit log under Reports', async ({ page }) => {
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF57 course ${Date.now()}`, short_description: 'x' } })).json();
  await api.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await expect(group(page, 'Settings').locator('a.nav-item')).toHaveText(['General', 'Certificates', 'Notifications', 'Security']);
  await expect(group(page, 'Reports').locator('a.nav-item')).toHaveText(['Reports Hub', 'Audit log']);

  const pages: Array<[string, string]> = [
    ['/settings', 'General'],
    ['/settings/certificates', 'Certificates'],
    ['/notifications-settings', 'Notifications'],
    ['/settings/security', 'Security'],
  ];
  for (const [path, name] of pages) {
    await page.locator('a.nav-item', { hasText: name }).click();
    await expect(page).toHaveURL(adminUrl(path));
    await expect(lit(page)).toHaveText([name]);
    await expect(page.locator('nav.crumbs')).toHaveText(new RegExp(`^\\s*Settings\\s*/\\s*${name}\\s*$`));
    await expect(page.locator('h1').first()).toHaveText(name);
  }

  await page.locator('a.nav-item', { hasText: 'Audit log' }).click();
  await expect(lit(page)).toHaveText(['Audit log']);

  await page.goto(adminUrl(`/courses/${course.id}`));
  await expect(lit(page)).toHaveText(['Courses']);
});
