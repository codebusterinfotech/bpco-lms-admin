// e2e-real/admin-set-password.real.spec.ts — admin-set passwords + import sheet (BP-1.3, DEC-21).
// Serial: later tests rely on people added by earlier ones.
import { expect, Page, test } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import writeXlsxFile from 'write-excel-file/node';
import { adminUrl, apiClient, fx, memberId, signedInClient } from './fixtures';

const TMP = join('test-results', 'import-files');

const adminSignIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

/** Password sign-in through the API; returns the login response body. */
const apiLogin = async (email: string, password: string) => {
  const api = await apiClient();
  const res = await api.post('/api/v1/auth/login', { data: { email, password } });
  const body = res.ok() ? await res.json() : null;
  await api.dispose();
  return { status: res.status(), body };
};

test.describe.serial('Admin-set passwords and import', () => {
  test.beforeAll(() => mkdirSync(TMP, { recursive: true }));

  test('invite page: "Set a password now" adds an active person who must change it', async ({ page }) => {
    await adminSignIn(page);
    await page.goto(adminUrl('/users/invite'));
    await page.getByPlaceholder('e.g., Aanya Sharma').fill('Pass Person');
    await page.getByPlaceholder('name@company.com').fill('pass.person@e2eco.test');
    await page.getByTestId('gender').click();
    await page.getByRole('option', { name: 'Female' }).click();
    await page.getByLabel('Set a password now').check();
    const add = page.getByRole('button', { name: 'Add person' });
    await page.locator('#invite-password').fill('short');
    await expect(add).toBeDisabled();
    await page.locator('#invite-password').fill('Temp@12345');
    await add.click();
    await expect(page.getByText('Person added')).toBeVisible();
    await expect(page).toHaveURL(adminUrl('/users'));

    const login = await apiLogin('pass.person@e2eco.test', 'Temp@12345');
    expect(login.status).toBe(200);
    expect(login.body.passwordChangeRequired).toBe(true);
  });

  test('invite page: a password set by another workspace admin does not carry over (SEC38)', async ({ page }) => {
    // Someone new to ElevityHub is added to e2eother by its admin, with no proof of the email.
    const other = await signedInClient(fx.users.otherAdmin.email, fx.users.otherAdmin.password, fx.other);
    const created = await other.post('/api/v1/users', {
      data: { email: 'has.login@e2eother.test', name: 'Has Login', roles: ['learner'], password: 'Own@12345', mustChangePassword: false },
    });
    expect(created.status()).toBe(201);
    await other.dispose();

    await adminSignIn(page);
    await page.goto(adminUrl('/users/invite'));
    await page.getByPlaceholder('e.g., Aanya Sharma').fill('Has Login');
    await page.getByPlaceholder('name@company.com').fill('has.login@e2eother.test');
    await page.getByTestId('gender').click();
    await page.getByRole('option', { name: 'Female' }).click();
    await page.getByLabel('Set a password now').check();
    await page.locator('#invite-password').fill('Admin@99999');
    await page.getByRole('button', { name: 'Add person' }).click();
    await expect(page.getByText('Invite sent')).toBeVisible();
    await expect(page.getByText('will use their existing password')).toHaveCount(0);

    const api = await apiClient(fx.other);
    expect((await api.post('/api/v1/auth/login', { data: { email: 'has.login@e2eother.test', password: 'Own@12345' } })).status()).not.toBe(200);
    await api.dispose();
  });

  test('user page: set a new password for a one-workspace member', async ({ page }) => {
    // A learner of its own: changing the seeded learner's password would break later spec files
    // that sign in as that learner (CI runs every file in one database, in name order).
    const P = { email: `set-pw-${Date.now()}@e2eco.test`, password: 'Own@12345' };
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const made = await adminApi.post('/api/v1/users', { data: { email: P.email, name: 'Set Password', roles: ['learner'], password: P.password, mustChangePassword: false } });
    expect(made.ok()).toBe(true);
    const id = await memberId(adminApi, P.email);
    await adminApi.dispose();

    await adminSignIn(page);
    await page.goto(adminUrl(`/users/${id}`));
    const card = page.getByTestId('password-card');
    await card.getByRole('button', { name: 'Set a new password' }).click();
    const dialog = page.getByRole('dialog', { name: 'Set a new password' });
    await dialog.getByLabel('New password').fill('Given@12345');
    await dialog.getByRole('button', { name: 'Set password' }).click();
    await expect(page.getByText('Password set')).toBeVisible();
    await expect(dialog).toHaveCount(0);

    expect((await apiLogin(P.email, P.password)).status).toBe(401);
    const login = await apiLogin(P.email, 'Given@12345');
    expect(login.body.passwordChangeRequired).toBe(true);
  });

  test('user page: someone in other workspaces too gets only the reset-link option', async ({ page }) => {
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const id = await memberId(adminApi, fx.users.otherAdmin.email);
    await adminApi.dispose();

    await adminSignIn(page);
    await page.goto(adminUrl(`/users/${id}`));
    const card = page.getByTestId('password-card');
    await expect(card).toContainText('uses the same login in other workspaces');
    await expect(card.getByRole('button', { name: 'Set a new password' })).toHaveCount(0);
  });

  test('import a CSV: preview, new department, import, rows to fix', async ({ page }) => {
    const csv = [
      'name,email,password,department,role',
      'Csv One,csv.one@e2eco.test,Sheet@12345,Field Sales,',
      'Csv Two,csv.two@e2eco.test,,field sales,instructor',
      'Bad Row,not-an-email,,,',
    ].join('\n');
    const file = join(TMP, 'people.csv');
    writeFileSync(file, csv);

    await adminSignIn(page);
    await page.goto(adminUrl('/users'));
    await page.getByRole('link', { name: 'Import people' }).click();
    await expect(page).toHaveURL(adminUrl('/users/import'));

    const template = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download CSV template' }).click();
    expect((await template).suggestedFilename()).toBe('elevityhub-people-template.csv');

    await page.getByTestId('import-file').setInputFiles(file);
    const table = page.getByTestId('import-table');
    await expect(table.locator('tbody tr')).toHaveCount(3);
    await expect(page.getByTestId('import-new-departments')).toContainText('Field Sales (2 rows)');
    await expect(table.locator('tr[data-result="error"]')).toContainText('Email is not valid.');
    await expect(table.locator('tr[data-result="error"] td').first()).toHaveText('4');

    await page.getByRole('button', { name: 'Import 2 people' }).click();
    await expect(page.getByText('Import finished')).toBeVisible();
    await expect(page.getByTestId('import-summary')).toContainText('1 with password');
    await expect(page.getByTestId('import-summary')).toContainText('1 invites');

    const fix = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download rows to fix' }).click();
    const content = readFileSync(await (await fix).path(), 'utf-8');
    expect(content).toContain('not-an-email');
    expect(content).toContain('Email is not valid.');
    expect(content).not.toContain('csv.one@e2eco.test');

    expect((await apiLogin('csv.one@e2eco.test', 'Sheet@12345')).body.passwordChangeRequired).toBe(true);
  });

  test('import an Excel file; running it again only skips', async ({ page }) => {
    const file = join(TMP, 'people.xlsx');
    await writeXlsxFile(
      [
        ['Full Name', 'Email Address', 'Dept'].map((value) => ({ value })),
        ['Xls One', 'xls.one@e2eco.test', 'Field Sales'].map((value) => ({ value })),
        ['Csv One', 'csv.one@e2eco.test', ''].map((value) => ({ value })),
      ],
    ).toFile(file);

    await adminSignIn(page);
    await page.goto(adminUrl('/users/import'));
    await page.getByTestId('import-file').setInputFiles(file);
    const table = page.getByTestId('import-table');
    await expect(table.locator('tr[data-result="invite_sent"]')).toContainText('xls.one@e2eco.test');
    await expect(table.locator('tr[data-result="skipped"]')).toContainText('csv.one@e2eco.test');
    await expect(page.getByTestId('import-new-departments')).toHaveCount(0);
    await page.getByRole('button', { name: 'Import 1 person' }).click();
    await expect(page.getByText('Import finished')).toBeVisible();

    await page.getByRole('button', { name: 'Import another sheet' }).click();
    await page.getByTestId('import-file').setInputFiles(file);
    await expect(table.locator('tr[data-result="skipped"]')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Import 0 people' })).toBeDisabled();
  });

  test('an admin with a temporary password is sent to "choose your own" first', async ({ page }) => {
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const created = await adminApi.post('/api/v1/users', {
      data: { email: 'temp.admin@e2eco.test', name: 'Temp Admin', roles: ['tenant_admin'], password: 'Temp@12345' },
    });
    expect(created.status()).toBe(201);
    await adminApi.dispose();

    await page.goto(adminUrl('/login'));
    await page.getByLabel('Email address').fill('temp.admin@e2eco.test');
    await page.locator('#password').fill('Temp@12345');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    // The page itself is in the learner app (not served by this dev server); check where we were sent.
    await expect.poll(() => new URL(page.url()).pathname).toBe('/choose-password');
  });
});
