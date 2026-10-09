// e2e-real/paused.real.spec.ts — workspace status in the admin app (BP-1.7, DEC-3, DEC-16).
// Uses the second workspace (fx.other). Runs before two-factor.real.spec.ts (file
// order), which turns on 2FA for that workspace's admin.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, setWorkspaceStatus, workspaceId } from './fixtures';

const O = fx.users.otherAdmin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login', fx.other));
  await page.getByLabel('Email address').fill(O.email);
  await page.locator('#password').fill(O.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
};

test.describe.serial('Workspace status in the admin app', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await workspaceId(fx.other, O.email, O.password);
  });
  test.afterAll(async () => setWorkspaceStatus(id, { status: 'active' }));

  test('paused: the admin lands on "Workspace paused" with the reason, deletion date and "Choose a plan"', async ({ page }) => {
    await setWorkspaceStatus(id, { status: 'paused', reason: 'trial_ended' });
    await signIn(page);
    await expect(page).toHaveURL(adminUrl('/paused', fx.other));
    await expect(page.getByRole('heading', { name: 'Your workspace is paused' })).toBeVisible();
    await expect(page.getByTestId('paused-reason')).toHaveText('Your free trial has ended.');
    await expect(page.getByTestId('paused-deletes')).toContainText('Your data is kept until');
    await expect(page.getByTestId('paused-choose-plan')).toHaveAttribute('href', /^https?:\/\//);

    // Other pages are not reachable.
    await page.goto(adminUrl('/users', fx.other));
    await expect(page).toHaveURL(adminUrl('/paused', fx.other));

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(adminUrl('/login', fx.other));
  });

  test('suspended: sign-in says so', async ({ page }) => {
    await setWorkspaceStatus(id, { status: 'suspended', reason: 'Test suspension' });
    await signIn(page);
    await expect(page.getByText('This workspace is suspended. Contact ElevityHub support.')).toBeVisible();
    await expect(page).toHaveURL(adminUrl('/login', fx.other));
  });

  test('trial and grace: full access with a banner for the admin', async ({ page }) => {
    await setWorkspaceStatus(id, { status: 'trial', endsAt: new Date(Date.now() + 5 * 86_400_000).toISOString() });
    await signIn(page);
    await expect(page).toHaveURL(adminUrl('/', fx.other));
    await expect(page.getByTestId('workspace-banner')).toContainText('Your trial ends on');

    await setWorkspaceStatus(id, { status: 'grace' });
    await page.reload();
    await expect(page.getByTestId('workspace-banner')).toContainText('Payment due. Renew by');

    await setWorkspaceStatus(id, { status: 'active' });
    await page.reload();
    await expect(page.getByTestId('workspace-banner')).toHaveCount(0);
  });
});
