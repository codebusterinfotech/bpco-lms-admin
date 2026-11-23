// e2e-real/audit.real.spec.ts: LMS admin Audit log page on the real API (user 2026-10-29).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, apiClient, fx, signedInClient, testCategoryId } from './fixtures';

test('a change made by an admin shows on the Audit log, opens to its details, and the filters narrow it', async ({ page }) => {
  const name = `Audit dept ${Date.now()}`;
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  expect((await api.post('/api/v1/departments', { data: { name } })).ok()).toBe(true);

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));

  await page.locator('.nav-item', { hasText: 'Audit log' }).click();
  await expect(page).toHaveURL(adminUrl('/audit'));

  await page.getByTestId('audit-search').fill(name);
  const row = page.locator('tr', { hasText: name }).first();
  await expect(row).toBeVisible();
  await row.getByTestId('audit-open').click();
  await expect(page.getByTestId('audit-panel')).toContainText('Full time');

  await page.getByTestId('audit-category').selectOption('quiz');
  await expect(page.getByTestId('audit-no-match')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByTestId('audit-total')).toBeVisible();
});

// ---- OP71 (DEC-186): the two tabs by role. Each test makes its own people; seeded users are never changed. ----

const PW = 'Person@12345';

async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** A new member made by the seeded admin; returns its id. */
async function addPerson(key: string, name: string, roles: string[], extra: Record<string, unknown> = {}): Promise<string> {
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const res = await admin.post('/api/v1/users', { data: { email: `${key}@e2eco.test`, name, roles, password: PW, mustChangePassword: false, ...extra } });
  expect(res.ok()).toBe(true);
  return (await res.json()).id as string;
}

/** One wrong password, so the person has a failed row on the Sign-in tab. */
async function wrongPassword(email: string): Promise<void> {
  const api = await apiClient();
  expect((await api.post('/api/v1/auth/login', { data: { email, password: 'Wrong@12345' } })).status()).toBe(401);
}

test('OP71 an admin sees both tabs; Sign-in activity shows a failed try in words, a person chip, and no IP', async ({ page }) => {
  const run = Date.now();
  const name = `OP71 Failed ${run}`;
  const email = `op71.failed.${run}@e2eco.test`;
  await addPerson(`op71.failed.${run}`, name, ['learner']);
  await wrongPassword(email);

  await signIn(page, fx.users.admin.email, fx.users.admin.password);
  await page.goto(adminUrl('/audit'));
  await expect(page.getByTestId('audit-tab-changes')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('audit-tab-sign-ins').click();
  await expect(page).toHaveURL(/tab=sign-ins/);

  await page.getByTestId('audit-search').fill(name);
  const row = page.locator('tbody tr', { hasText: 'Sign-in failed: wrong password' }).first();
  await expect(row).toContainText(name);
  await expect(row).toContainText('Failed');
  await row.getByTestId('audit-who').click();
  await expect(page.getByTestId('audit-person')).toContainText(name);
  await page.locator('tbody tr', { hasText: 'Sign-in failed' }).first().getByTestId('audit-open').click();
  await expect(page.getByTestId('audit-panel')).toContainText('Sign-in page');
  await expect(page.locator('.table-wrapper')).not.toContainText(/IP address|127\.0\.0\.1|::1/);

  await page.getByTestId('audit-help').click();
  await expect(page.getByTestId('audit-help-panel')).toContainText('How long it is kept');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('audit-help-panel')).toHaveCount(0);
});

test('OP71 an instructor gets Audit log in the menu and sees only changes to their own courses', async ({ page }) => {
  const run = Date.now();
  const email = `op71.ins.${run}@e2eco.test`;
  await addPerson(`op71.ins.${run}`, 'OP71 Instructor', ['learner', 'instructor']);
  const ins = await signedInClient(email, PW);
  const own = `OP71 own course ${run}`;
  expect((await ins.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(ins), title: own, short_description: 'Own' } })).ok()).toBe(true);
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const other = `OP71 other course ${run}`;
  expect((await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: other, short_description: 'Other' } })).ok()).toBe(true);

  await signIn(page, email, PW);
  await page.locator('.nav-item', { hasText: 'Audit log' }).click();
  await expect(page).toHaveURL(adminUrl('/audit'));
  await expect(page.getByTestId('audit-sub')).toContainText('courses you own or co-teach');
  await expect(page.getByTestId('audit-tab-sign-ins')).toHaveCount(0);
  await page.getByTestId('audit-search').fill(`OP71`);
  await expect(page.locator('tbody tr', { hasText: own }).first()).toBeVisible();
  await expect(page.locator('tbody tr', { hasText: other })).toHaveCount(0);
  await expect(page.locator('tbody tr', { hasText: own }).first().getByTestId('audit-role')).toHaveText('Instructor');
});

test('OP71 a manager gets Audit log in the menu and sees only their team sign-ins', async ({ page }) => {
  const run = Date.now();
  const mgrEmail = `op71.mgr.${run}@e2eco.test`;
  const mgrId = await addPerson(`op71.mgr.${run}`, 'OP71 Manager', ['learner', 'manager']);
  const teamName = `OP71 Team ${run}`;
  await addPerson(`op71.team.${run}`, teamName, ['learner'], { managerId: mgrId });
  const outsider = `OP71 Outsider ${run}`;
  await addPerson(`op71.out.${run}`, outsider, ['learner']);
  await wrongPassword(`op71.team.${run}@e2eco.test`);
  await wrongPassword(`op71.out.${run}@e2eco.test`);

  await signIn(page, mgrEmail, PW);
  await page.locator('.nav-item', { hasText: 'Audit log' }).click();
  await expect(page.getByTestId('audit-sub')).toContainText('people who report to you');
  await expect(page.getByTestId('audit-tab-changes')).toHaveCount(0);
  await expect(page.locator('tbody tr', { hasText: teamName }).first()).toBeVisible();
  await expect(page.locator('tbody tr', { hasText: outsider })).toHaveCount(0);
});

test('OP71 a learner never reaches the Audit log', async ({ page }) => {
  const run = Date.now();
  const email = `op71.learner.${run}@e2eco.test`;
  await addPerson(`op71.learner.${run}`, 'OP71 Learner', ['learner']);
  const api = await signedInClient(email, PW);
  expect((await api.get('/api/v1/admin/audit-logs')).status()).toBe(403);
  expect((await api.get('/api/v1/admin/audit-logs/sign-ins')).status()).toBe(403);

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(PW);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.goto(adminUrl('/audit'));
  await expect(page).not.toHaveURL(adminUrl('/audit'));
  await expect(page.getByTestId('audit-search')).toHaveCount(0);
});
