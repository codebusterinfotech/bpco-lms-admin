// e2e-real/pickers-op196.real.spec.ts: OP196. The owner and collaborator pickers offer only workspace
// admins and instructors: never a learner, never the current owner, and (collaborators) never someone
// already added. Picking a learner used to end in "User must be an Instructor or Workspace Admin."
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;
const L = fx.users.plain;

async function signIn(page: Page) {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/**
 * The emails of the dropdown that is open now. Each option reads "Name · email"; whole emails
 * are compared (OP222), so admin@e2eco.test does not match temp.admin@e2eco.test.
 */
async function openEmails(page: Page): Promise<string[]> {
  const items = page.locator('.p-select-overlay li[role="option"]');
  await expect(items.first()).toBeVisible();
  return (await items.allInnerTexts()).map((t) => t.split(' · ').pop()!.trim());
}

test('the collaborator and owner pickers list only admins and instructors, not the owner or someone added', async ({ page }) => {
  const stamp = Date.now();
  const admin = await signedInClient(A.email, A.password);
  const instA = `op196.a.${stamp}@e2eco.test`;
  const instB = `op196.b.${stamp}@e2eco.test`;
  const idA = (await (await admin.post('/api/v1/users', { data: { email: instA, name: 'OP196 Added', roles: ['learner', 'instructor'], password: 'Instructor@12345', mustChangePassword: false } })).json()).id as string;
  expect((await admin.post('/api/v1/users', { data: { email: instB, name: 'OP196 Free', roles: ['learner', 'instructor'], password: 'Instructor@12345', mustChangePassword: false } })).ok()).toBe(true);
  const course = await (await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `OP196 course ${stamp}`, short_description: 'x' } })).json();
  expect((await admin.post(`/api/v1/admin/courses/${course.id}/collaborators`, { data: { user_id: idA } })).ok()).toBe(true);
  await admin.dispose();

  await signIn(page);
  await page.goto(adminUrl(`/courses/${course.id}`));

  // Collaborators tab: the free instructor yes; the learner, the owner and the one already added no.
  const usersForCollab = page.waitForResponse((r) => r.url().includes('/api/v1/users?'));
  await page.locator('.tab', { hasText: 'Collaborators' }).click();
  await expect(page.locator('.owner-row')).toBeVisible();
  await usersForCollab; // the picker's list
  await page.locator('.add-row p-select').click();
  let opts = await openEmails(page);
  expect(opts).toContain(instB);
  expect(opts).not.toContain(L.email);
  expect(opts).not.toContain(A.email);
  expect(opts).not.toContain(instA);
  await page.keyboard.press('Escape');

  // Settings › Owner: instructors (the collaborator too) yes; the learner and the owner no.
  const usersForOwner = page.waitForResponse((r) => r.url().includes('/api/v1/users?'));
  await page.locator('.tab', { hasText: 'Settings' }).click();
  await usersForOwner;
  await page.locator('.reassign-row p-select').click();
  opts = await openEmails(page);
  expect(opts).toContain(instA);
  expect(opts).toContain(instB);
  expect(opts).not.toContain(L.email);
  expect(opts).not.toContain(A.email);
});
