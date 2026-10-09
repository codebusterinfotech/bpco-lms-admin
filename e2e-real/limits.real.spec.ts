// e2e-real/limits.real.spec.ts — plan limits in the admin app (BP-1.8, DEC-16).
// Uses the second workspace (fx.other); runs before two-factor.real.spec.ts (file order).
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, setWorkspaceLimits, signedInClient, workspaceId } from './fixtures';

const O = fx.users.otherAdmin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login', fx.other));
  await page.getByLabel('Email address').fill(O.email);
  await page.locator('#password').fill(O.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/', fx.other));
};

test.describe.serial('Plan limits in the admin app', () => {
  let id = '';
  test.beforeAll(async () => {
    id = await workspaceId(fx.other, O.email, O.password);
  });
  test.afterAll(async () => setWorkspaceLimits(id, { maxUsers: null, storageGb: null }));

  test('no limit: no banner, invite page open', async ({ page }) => {
    await setWorkspaceLimits(id, { maxUsers: null, storageGb: null });
    await signIn(page);
    await expect(page.getByTestId('limit-banner')).toHaveCount(0);
    await page.goto(adminUrl('/users/invite', fx.other));
    await expect(page.getByTestId('user-limit')).toHaveCount(0);
  });

  test('at the user limit: banner, invite and import pages say so upfront', async ({ page }) => {
    // Set the limit to exactly the people already there (other suites may have added some).
    const api = await signedInClient(O.email, O.password, fx.other);
    const used: number = (await (await api.get('/api/v1/workspace-status')).json()).usage.users.used;
    await api.dispose();
    await setWorkspaceLimits(id, { maxUsers: used });
    const allows = `Your plan allows ${used} ${used === 1 ? 'user' : 'users'}.`;

    await signIn(page);
    await expect(page.getByTestId('limit-banner')).toContainText(`${used} of ${used} users`);

    await page.goto(adminUrl('/users/invite', fx.other));
    await expect(page.getByTestId('user-limit')).toContainText(allows);
    await expect(page.getByRole('button', { name: 'Send invite' })).toBeDisabled();

    await page.goto(adminUrl('/users/import', fx.other));
    await expect(page.getByTestId('user-limit')).toContainText(allows);
  });
});
