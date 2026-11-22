// e2e-real/builder-storage-pill.real.spec.ts: LF22, storage in the course builder and on the Courses list.
// Builder: this course's size, a ring for the workspace's share of the plan, and a pop-up with the split.
// Courses list: the workspace meter (used of plan, bar, percent).
import { Page, expect, test } from '@playwright/test';
import { adminUrl, fx, setWorkspaceLimits, signedInClient, workspaceId, testCategoryId } from './fixtures';

const signIn = async (page: Page) => {
  const A = fx.users.admin;
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
};

test('storage: builder shows this course with a ring and a pop-up; Courses list shows the workspace meter', async ({ page }) => {
  const A = fx.users.admin;
  const wsId = await workspaceId(fx.tenant, A.email, A.password);
  const admin = await signedInClient(A.email, A.password);
  const created = await admin.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(admin), title: `LF22 storage ${Date.now()}`, short_description: 'Short' } });
  const courseId = (await created.json())['id'] as string;
  await admin.patch(`/api/v1/admin/courses/${courseId}`, { data: { full_description: `<p>${'About. '.repeat(400)}</p>` } });
  await admin.dispose();

  try {
    await setWorkspaceLimits(wsId, { storageGb: 2 });
    await signIn(page);

    // Courses list: the workspace meter.
    await page.goto(adminUrl('/courses'));
    const meter = page.getByTestId('storage-meter');
    await expect(meter).toContainText('Storage');
    await expect(meter).toContainText(/ of 2 GB/);
    await expect(meter.locator('.storage-meter__bar')).toHaveCount(1);
    await expect(meter).toContainText(/\d+%/);
    await expect(meter.locator('app-help-tip')).toHaveCount(1);
    await expect(meter.getByText(/Upgrade/)).toHaveCount(0); // far below 80%

    // Builder: this course's size and the ring.
    await page.goto(adminUrl(`/courses/${courseId}`));
    const pill = page.getByTestId('storage-pill');
    await expect(pill).toHaveText(/^\s*\d+(\.\d)? (KB|MB)\s*$/);
    await expect(pill.locator('.storage-ring')).toHaveCount(1);

    // The pop-up: split bar and numbers, no "See courses by size".
    await pill.click();
    const pop = page.getByTestId('storage-pop');
    await expect(pop).toBeVisible();
    await expect(pop).toContainText('This course');
    await expect(pop).toContainText('Other courses');
    await expect(pop).toContainText('Free');
    await expect(pop).toContainText(/ of 2 GB used \(\d+%\)/);
    await expect(pop).not.toContainText('See courses by size');
    await page.keyboard.press('Escape');
    await expect(pop).toHaveCount(0);

    // No limit on the plan: no ring, no bar; the pop-up shows this course and all courses.
    await setWorkspaceLimits(wsId, { storageGb: null });
    await page.reload();
    await expect(pill.locator('.storage-ring')).toHaveCount(0);
    await pill.click();
    await expect(pop).toContainText('This course');
    await expect(pop).toContainText('All courses');
    await expect(pop).not.toContainText('Free');
    await page.goto(adminUrl('/courses'));
    await expect(meter).toContainText(/ used/);
    await expect(meter.locator('.storage-meter__bar')).toHaveCount(0);
  } finally {
    await setWorkspaceLimits(wsId, { storageGb: null });
  }
});
