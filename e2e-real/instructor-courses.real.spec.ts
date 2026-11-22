// e2e-real/instructor-courses.real.spec.ts: LF3, an instructor authors their own courses (user 2026-11-05, option a).
// The API already limits an instructor to courses they own or share; the admin app must let them in,
// land them on Courses, and hide the admin-only actions so nothing they see answers 403.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const PASSWORD = 'Instructor@12345';

test('an instructor lands on Courses, builds their own course, and meets no admin-only screen or call', async ({ page }) => {
  const stamp = Date.now();
  const email = `lf3.instructor.${stamp}@e2eco.test`;
  const title = `LF3 instructor course ${stamp}`;

  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const add = await admin.post('/api/v1/users', {
    data: { email, name: 'LF3 Instructor', roles: ['learner', 'instructor'], password: PASSWORD, mustChangePassword: false },
  });
  expect(add.ok()).toBe(true);
  const instructor = await signedInClient(email, PASSWORD);
  const created = await instructor.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(instructor), title, short_description: 'Made by an instructor' } });
  expect(created.ok()).toBe(true);
  const courseId = (await created.json()).id as string;

  const refused: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() === 403) refused.push(`${r.request().method()} ${new URL(r.url()).pathname}`);
  });

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  // Lands on Courses, not on "You need an administrator role".
  await expect(page).toHaveURL(adminUrl('/courses'));
  const nav = page.locator('nav, aside').first();
  await expect(nav.getByText('Courses', { exact: true })).toBeVisible();
  await expect(nav.getByText('Users', { exact: true })).toHaveCount(0);
  await expect(nav.getByText('Categories', { exact: true })).toHaveCount(0);
  await expect(page.getByText(title)).toBeVisible();

  // The builder opens and every tab loads without an admin-only call.
  await page.goto(adminUrl(`/courses/${courseId}`));
  await expect(page.locator('.tab', { hasText: 'Content' })).toBeVisible();
  for (const tab of ['Settings', 'Collaborators', 'Enrolments', 'Analytics', 'Content']) {
    await page.locator('.tab', { hasText: tab }).click();
    await page.waitForLoadState('networkidle');
  }
  await page.locator('.tab', { hasText: 'Collaborators' }).click();
  await expect(page.getByText('Add a collaborator')).toHaveCount(0);
  await page.locator('.tab', { hasText: 'Enrolments' }).click();
  await expect(page.getByRole('button', { name: /Assign learners/ })).toHaveCount(0);

  // An admin-only page still sends the instructor back to Courses.
  await page.goto(adminUrl('/users'));
  await expect(page).toHaveURL(adminUrl('/courses'));

  expect(refused).toEqual([]);
});

test('an instructor opens Reports and the four reports they may see, with no admin-only number, filter or call', async ({ page }) => {
  const stamp = Date.now();
  const email = `lf3.reports.${stamp}@e2eco.test`;
  const admin = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const add = await admin.post('/api/v1/users', {
    data: { email, name: 'LF3 Report Instructor', roles: ['learner', 'instructor'], password: PASSWORD, mustChangePassword: false },
  });
  expect(add.ok()).toBe(true);

  const refused: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() === 403) refused.push(`${r.request().method()} ${new URL(r.url()).pathname}`);
  });

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/courses'));

  await page.goto(adminUrl('/reports'));
  await expect(page.locator('.report-tile', { hasText: 'Learner Progress' })).toBeVisible();
  await expect(page.getByText('Compliance snapshot')).toHaveCount(0);
  await expect(page.locator('.report-tile', { hasText: 'Department Summary' })).toHaveCount(0);
  await page.waitForLoadState('networkidle');

  for (const path of ['learner-progress', 'overdue-at-risk', 'quiz-performance', 'certificate-issuance']) {
    await page.goto(adminUrl(`/reports/${path}`));
    await page.waitForLoadState('networkidle');
    for (const word of ['All departments', 'All cohorts', 'All managers', 'All signatories']) {
      await expect(page.getByText(word, { exact: true })).toHaveCount(0);
    }
  }

  expect(refused).toEqual([]);
});
