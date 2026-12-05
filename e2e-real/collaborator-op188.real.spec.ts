// e2e-real/collaborator-op188.real.spec.ts: OP188 (DEC-218 Q4, batch 5 answers 2026-12-05).
// A collaborator edits content only: no Publish button, Settings read-only with a note and no
// Danger zone, no Archive in the Courses list, and the Collaborators tab says exactly that.
// The owner (here the admin) still sees all of it. No screen leads the collaborator to a 403.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const PASSWORD = 'Instructor@12345';

test('a collaborator sees content tools only: no Publish, read-only Settings, no Archive', async ({ page }) => {
  const stamp = Date.now();
  const email = `op188.collab.${stamp}@e2eco.test`;
  const title = `OP188 collab course ${stamp}`;

  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const add = await admin.post('/api/v1/users', {
    data: { email, name: 'OP188 Collaborator', roles: ['learner', 'instructor'], password: PASSWORD, mustChangePassword: false },
  });
  expect(add.ok()).toBe(true);
  const collabId = (await add.json()).id as string;
  const created = await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title, short_description: 'Owned by the admin' } });
  expect(created.ok()).toBe(true);
  const courseId = (await created.json()).id as string;
  expect((await admin.post(`/api/v1/admin/courses/${courseId}/collaborators`, { data: { user_id: collabId } })).ok()).toBe(true);

  const refused: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() === 403) refused.push(`${r.request().method()} ${new URL(r.url()).pathname}`);
  });

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/courses'));

  // Courses list: the row menu has Edit but no Archive.
  const row = page.locator('tr', { hasText: title });
  await row.getByRole('button', { name: 'Row actions' }).click();
  const menu = page.locator('.row-menu');
  await expect(menu.getByText('Edit', { exact: true })).toBeVisible();
  await expect(menu.getByText('Archive', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Builder: a draft course, but no Publish button for a collaborator.
  await page.goto(adminUrl(`/courses/${courseId}`));
  await expect(page.locator('.tab', { hasText: 'Content' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Publish/ })).toHaveCount(0);

  // Settings: the note, every field shown but not changeable, no Danger zone.
  await page.locator('.tab', { hasText: 'Settings' }).click();
  await expect(page.getByTestId('settings-readonly')).toHaveText('Only the course owner or a workspace admin can change these settings.');
  await expect(page.locator('#cst-estimated-duration-in-minutes')).toBeDisabled();
  await expect(page.locator('#cst-default-due-date-optional')).toBeDisabled();
  await expect(page.locator('#set-certificate input[type="checkbox"]')).toBeDisabled();
  await expect(page.locator('#set-danger')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Archive', exact: true })).toHaveCount(0);

  // Collaborators tab: the agreed text.
  await page.locator('.tab', { hasText: 'Collaborators' }).click();
  await expect(page.locator('.collab__sub')).toHaveText(
    "The owner can edit everything, change Settings, publish and archive. Only a workspace admin can change the owner or collaborators, set the certificate's custom title, subtitle or signatory, or delete the course. Collaborators can edit the course details, modules, lessons and quizzes, including adding and deleting them. They can see Settings but cannot change them, and cannot publish, archive or delete the course.",
  );

  await expect(page.locator('.owner-row .user-added')).toHaveText("Owner · can't be removed");

  expect(refused).toEqual([]);
});

test('the owner still sees Publish, editable Settings and the Danger zone', async ({ page }) => {
  const stamp = Date.now();
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const created = await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `OP188 owner course ${stamp}`, short_description: 'x' } });
  const courseId = (await created.json()).id as string;

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.endsWith('/login'));
  await page.goto(adminUrl(`/courses/${courseId}`));
  await expect(page.getByRole('button', { name: /^Publish/ })).toBeVisible();
  await page.locator('.tab', { hasText: 'Settings' }).click();
  await expect(page.getByTestId('settings-readonly')).toHaveCount(0);
  await expect(page.locator('#cst-estimated-duration-in-minutes')).toBeEnabled();
  await expect(page.locator('#set-danger')).toBeVisible();
});
