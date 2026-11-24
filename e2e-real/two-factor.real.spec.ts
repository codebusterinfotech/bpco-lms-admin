// e2e-real/two-factor.real.spec.ts — admin side of the 2FA rules (DEC-24).
// Serial: later tests rely on the state earlier ones leave (who has 2FA on).
import { expect, Page, test } from '@playwright/test';
import { generate } from 'otplib';
import { adminUrl, enrolTwoFactor, fx, memberId, signedInClient } from './fixtures';

const passwordStep = async (page: Page, email: string, password: string, tenant = fx.tenant) => {
  await page.goto(adminUrl('/login', tenant));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};

test.describe.serial('Two-factor in the admin app', () => {
  // The seeded admin never gets 2FA here; tests that switch it on use admins of their own.
  test('SEC54 setting 2FA up on the Security page asks for the current password first', async ({ page }) => {
    // A fresh admin of its own (no 2FA), so the test does not depend on what earlier tests switched on.
    const M = { email: `sec54-${Date.now()}@e2eco.test`, password: 'Sec54@12345' };
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const made = await adminApi.post('/api/v1/users', { data: { email: M.email, name: 'Sec Fiftyfour', roles: ['tenant_admin'], password: M.password, mustChangePassword: false } });
    expect(made.ok()).toBe(true);
    await adminApi.dispose();
    await passwordStep(page, M.email, M.password);
    await expect(page).toHaveURL(adminUrl('/'));
    await page.goto(adminUrl('/settings/security'));
    const pw = page.getByLabel('Current password');
    await pw.fill('Wrong@12345');
    await page.getByRole('button', { name: 'Set up', exact: true }).click();
    await expect(page.getByText('Current password is incorrect.')).toBeVisible();
    await expect(page.getByAltText('QR code for your authenticator app')).toHaveCount(0);
    await pw.fill(M.password);
    await page.getByRole('button', { name: 'Set up', exact: true }).click();
    await expect(page.getByAltText('QR code for your authenticator app')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click(); // started only, never switched on
  });

  test('"Require two-factor for admins" keeps an admin on the security page until enrolled', async ({ page }) => {
    const O = fx.users.otherAdmin;

    // Switch the rule on from Settings.
    await passwordStep(page, O.email, O.password, fx.other);
    await expect(page).toHaveURL(adminUrl('/', fx.other));
    await page.goto(adminUrl('/settings', fx.other));
    const toggle = page.locator('#require-admin-2fa');
    await expect(toggle).not.toBeChecked();
    await toggle.check({ force: true });
    await expect(toggle).toBeChecked();

    // A fresh sign-in now lands on the security page with the banner.
    await page.context().clearCookies();
    await passwordStep(page, O.email, O.password, fx.other);
    await expect(page).toHaveURL(adminUrl('/settings/security', fx.other));
    await expect(page.locator('.required-banner')).toBeVisible();

    // Other pages are blocked.
    await page.goto(adminUrl('/users', fx.other));
    await expect(page).toHaveURL(adminUrl('/settings/security', fx.other));

    // Once 2FA is on, the admin app opens up again.
    await enrolTwoFactor(O.email, O.password, fx.other);
    await page.goto(adminUrl('/users', fx.other));
    await expect(page).toHaveURL(adminUrl('/users', fx.other));
    await expect(page.locator('.required-banner')).toHaveCount(0);
  });

  test('an admin can turn off 2FA for a single-workspace member', async ({ page }) => {
    const T = fx.users.twofa;
    await enrolTwoFactor(T.email, T.password);
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const id = await memberId(adminApi, T.email);
    await adminApi.dispose();

    await passwordStep(page, fx.users.admin.email, fx.users.admin.password);
    await expect(page).toHaveURL(adminUrl('/'));
    await page.goto(adminUrl(`/users/${id}`));

    const card = page.getByTestId('two-factor-card');
    await expect(card).toContainText('On');
    await card.getByRole('button', { name: 'Turn off two-factor' }).click();
    await expect(page.getByText('Turn off two-factor?')).toBeVisible();
    await page.getByRole('button', { name: 'Turn off', exact: true }).click();
    await expect(card).toContainText('Off');
    await expect(card.getByRole('button', { name: 'Turn off two-factor' })).toHaveCount(0);
  });

  test('a member who uses the same login elsewhere cannot have 2FA turned off here', async ({ page }) => {
    // otherAdmin enrolled 2FA in the first test and is also invited to this workspace.
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const id = await memberId(adminApi, fx.users.otherAdmin.email);
    await adminApi.dispose();

    await passwordStep(page, fx.users.admin.email, fx.users.admin.password);
    await expect(page).toHaveURL(adminUrl('/'));
    await page.goto(adminUrl(`/users/${id}`));

    const card = page.getByTestId('two-factor-card');
    await expect(card).toContainText('On');
    await expect(card).toContainText('uses the same login in other workspaces');
    await expect(card.getByRole('button', { name: 'Turn off two-factor' })).toHaveCount(0);
  });

  test('admin sign-in with 2FA: trusted device skips the code next time', async ({ page }) => {
    // An admin of its own: switching 2FA on for the seeded admin would break later spec files
    // that sign in as that admin with only a password (CI runs every file in one database, in name order).
    const A = { email: `twofa-admin-${Date.now()}@e2eco.test`, password: 'TwoFaAdmin@12345' };
    const adminApi = await signedInClient(fx.users.admin.email, fx.users.admin.password);
    const made = await adminApi.post('/api/v1/users', { data: { email: A.email, name: 'Trusted Device', roles: ['tenant_admin'], password: A.password, mustChangePassword: false } });
    expect(made.ok()).toBe(true);
    await adminApi.dispose();
    const { secret, recoveryCodes } = await enrolTwoFactor(A.email, A.password);

    // Code step, with the reset link and the trust option.
    await passwordStep(page, A.email, A.password);
    await expect(page.getByLabel('Authentication code')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Lost your phone and backup codes?' })).toHaveAttribute('href', '/2fa-reset');

    // A wrong code keeps the code step.
    await page.getByLabel('Authentication code').fill('000000');
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByLabel('Authentication code')).toBeVisible();

    // A real code + "trust this device" signs in. Enrolment just used the current
    // window's code and the API rejects a replay, so use the next window's code
    // (accepted within the API's clock tolerance).
    const nextCode = await generate({ secret, epoch: Math.floor(Date.now() / 1000) + 30 });
    await page.getByLabel('Authentication code').fill(nextCode);
    await page.getByLabel('Trust this device for 30 days').check();
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(page).toHaveURL(adminUrl('/'));
    expect((await page.context().cookies()).some((c) => c.name === 'elevity_td')).toBe(true);

    // Sign out (drop the session cookies, keep the trusted-device one): no code asked.
    await page.context().clearCookies({ name: /^elevity_(auth|refresh)$/ });
    await passwordStep(page, A.email, A.password);
    await expect(page).toHaveURL(adminUrl('/'));
    await expect(page.locator('h1.hd-title')).toHaveText(/^Good (morning|afternoon|evening), /); // LF49 dashboard header (OP106)

    // Without the trusted-device cookie, a backup code still works.
    await page.context().clearCookies();
    await passwordStep(page, A.email, A.password);
    await page.getByLabel('Authentication code').fill(recoveryCodes[0]);
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(page).toHaveURL(adminUrl('/'));
  });
});
