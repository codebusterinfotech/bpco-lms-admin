// e2e-real/reporting-manager.real.spec.ts: LF48 part 1 (user 2026-11-08). The reporting manager can be set,
// changed and removed on Edit user, and set on Invite, from a list of people with the Manager role. It used
// to be a locked "Phase 1.5" field; only the Users list bulk action could set it.
import { APIRequestContext, Page, expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const HELP = 'Who this person reports to. Their manager sees them in My Team.';

async function signIn(page: Page) {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
}

async function pick(page: Page, name: string) {
  const picker = page.getByTestId('reporting-manager');
  await picker.click();
  await page.waitForTimeout(300);
  await page.locator('.p-select-option', { hasText: name }).click();
  await expect(picker).toContainText(name);
}

test('LF48 reporting manager can be set and removed on Edit user, and set on Invite', async ({ page }) => {
  const run = Date.now().toString(36);
  const A = fx.users.admin;
  const api: APIRequestContext = await signedInClient(A.email, A.password);
  const add = async (email: string, name: string, roles: string[]) => {
    const res = await api.post('/api/v1/users', { data: { email, name, roles, password: 'Passw0rd!x', mustChangePassword: false } });
    if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
    return res.json();
  };
  const mgrName = `Mgr ${run}`;
  await add(`mgr.${run}@e2eco.test`, mgrName, ['manager']);
  const person = await add(`person.${run}@e2eco.test`, `Person ${run}`, ['learner']);
  const managerOf = async (id: string) => ((await (await api.get(`/api/v1/users/${id}`)).json()).manager?.name ?? null) as string | null;

  await signIn(page);

  // Edit user: set.
  await page.goto(adminUrl(`/users/${person.id}/edit`));
  await expect(page.getByTestId('reporting-manager')).toContainText('None');
  await expect(page.getByText(HELP)).toBeVisible();
  await expect(page.locator('.tag-future')).toHaveCount(0); // no "Phase 1.5" badges left
  await page.getByTestId('gender').click();
  await page.getByRole('option', { name: 'Female' }).click();
  await pick(page, mgrName);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(adminUrl('/users'));
  expect(await managerOf(person.id)).toBe(mgrName);

  // Edit user: remove.
  await page.goto(adminUrl(`/users/${person.id}/edit`));
  await expect(page.getByTestId('reporting-manager')).toContainText(mgrName);
  await page.getByTestId('reporting-manager').locator('.p-select-clear-icon').click();
  await expect(page.getByTestId('reporting-manager')).toContainText('None');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(adminUrl('/users'));
  expect(await managerOf(person.id)).toBeNull();

  // LF48 part 2: department head is a clear read-only line with a link to the Departments page.
  await page.goto(adminUrl(`/users/${person.id}/edit`));
  const head = page.getByTestId('department-head');
  await expect(head).toContainText('Not a department head');
  const dept = await (await api.post('/api/v1/departments', { data: { name: `Dept ${run}`, departmentHeadId: person.id } })).json();
  expect(dept.id).toBeTruthy();
  await page.goto(adminUrl(`/users/${person.id}/edit`));
  await expect(head).toContainText(`Head of Dept ${run}`);
  await head.getByRole('link', { name: 'Change on the Departments page' }).click();
  await expect(page).toHaveURL(adminUrl('/departments'));

  // Invite: set at the start.
  await page.goto(adminUrl('/users/invite'));
  await page.getByPlaceholder('e.g., Aanya Sharma').fill(`New ${run}`);
  await page.getByPlaceholder('name@company.com').fill(`new.${run}@e2eco.test`);
  await page.getByLabel('Set a password now').check();
  await page.getByTestId('gender').click();
  await page.getByRole('option', { name: 'Female' }).click();
  await page.locator('#invite-password').fill('Temp@12345');
  await expect(page.getByText(HELP)).toBeVisible();
  await pick(page, mgrName);
  await page.getByRole('button', { name: 'Add person' }).click();
  await expect(page).toHaveURL(adminUrl('/users'));
  const list = await (await api.get(`/api/v1/users?q=${encodeURIComponent(`new.${run}@e2eco.test`)}`)).json();
  expect(await managerOf(list.items[0].id)).toBe(mgrName);
  await api.dispose();
});
