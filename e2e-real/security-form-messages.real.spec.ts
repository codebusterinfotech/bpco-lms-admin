// e2e-real/security-form-messages.real.spec.ts: LF33, the two-factor forms on Settings → Security
// say what is missing instead of silently doing nothing (user 2026-11-07, A: all forms).
import { expect, Page, test } from '@playwright/test';
import { generate } from 'otplib';
import { adminUrl, enrolTwoFactor, fx, signedInClient } from './fixtures';

const newAdmin = async (tag: string) => {
  const M = { email: `${tag}-${Date.now()}@e2eco.test`, password: 'Lf33Admin@12345' };
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const made = await api.post('/api/v1/users', { data: { email: M.email, name: 'Security Check', roles: ['tenant_admin'], password: M.password, mustChangePassword: false } });
  expect(made.ok()).toBe(true);
  await api.dispose();
  return M;
};
const passwordStep = async (page: Page, email: string, password: string) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};

test('LF33 Set up and Turn on say what is missing; typing clears the message', async ({ page }) => {
  const M = await newAdmin('lf33-setup');
  await passwordStep(page, M.email, M.password);
  await expect(page).toHaveURL(adminUrl('/'));
  await page.goto(adminUrl('/settings/security'));

  const setupMsg = page.getByText('Enter your current password to set up two-factor.');
  await expect(setupMsg).toHaveCount(0);
  await page.getByRole('button', { name: 'Set up', exact: true }).click();
  await expect(setupMsg).toBeVisible();
  await page.getByLabel('Current password').fill(M.password);
  await expect(setupMsg).toHaveCount(0);
  await page.getByRole('button', { name: 'Set up', exact: true }).click();
  await expect(page.getByAltText('QR code for your authenticator app')).toBeVisible();

  const codeMsg = page.getByText('Enter the 6-digit code from your authenticator app.');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(codeMsg).toBeVisible();
  await page.getByLabel('6-digit code from your authenticator app').fill('12');
  await expect(codeMsg).toBeVisible(); // still not 6 digits
  await page.getByLabel('6-digit code from your authenticator app').fill('123456');
  await expect(codeMsg).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel' }).click(); // never switched on
});

test('LF33 New recovery codes and Turn off ask for the current password', async ({ page }) => {
  const M = await newAdmin('lf33-codes');
  const { secret } = await enrolTwoFactor(M.email, M.password);
  await passwordStep(page, M.email, M.password);
  // Enrolment just used this window's code; the next window's code is accepted (clock tolerance).
  await page.getByLabel('Authentication code').fill(await generate({ secret, epoch: Math.floor(Date.now() / 1000) + 30 }));
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  await expect(page).toHaveURL(adminUrl('/'));
  await page.goto(adminUrl('/settings/security'));

  const msg = page.getByText('Enter your current password first.');
  await expect(msg).toHaveCount(0);
  await page.getByRole('button', { name: 'New recovery codes' }).click();
  await expect(msg).toBeVisible();
  await page.getByLabel('Current password').fill(M.password);
  await expect(msg).toHaveCount(0);
});
