// e2e-real/lists-past-100-op162.real.spec.ts: OP162 (user 2026-12-10, b). The API sends at most 100
// courses a page. A published course made before 100 others (newest first) sits past the first page;
// it can still be picked in Users › Enrol in course, and it shows on the Courses list page.
import { expect, test, type APIRequestContext } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};

async function publishedCourse(api: APIRequestContext, title: string): Promise<string> {
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const id = course['id'] as string;
  await ok(await api.patch(`/api/v1/admin/courses/${id}`, { data: { cover_image_url: GIF } }));
  const mod = await ok(await api.post(`/api/v1/admin/courses/${id}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await api.post(`/api/v1/admin/courses/${id}/publish`));
  return id;
}

test('OP162-1 a course past the first 100 can be picked in Users › Enrol in course and shows on the Courses list', async ({ page }) => {
  test.setTimeout(240_000); // makes 100 courses through the API
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const stamp = Date.now();
  const title = `OP162 oldest ${stamp}`;
  await publishedCourse(api, title);
  const category = await testCategoryId(api);
  for (let i = 0; i < 100; i++) {
    await ok(await api.post('/api/v1/admin/courses', { data: { category_id: category, title: `OP162 filler ${stamp} ${i}`, short_description: 'Short' } }));
  }
  // Check the setup: the first page of 100 (newest first) really leaves it out.
  const firstPage = (await ok(await api.get('/api/v1/admin/courses?limit=100'))) as unknown as { items: { title: string }[] };
  expect(firstPage.items.some((c) => c.title === title)).toBe(false);
  const email = `op162.${stamp}@e2eco.test`;
  await ok(await api.post('/api/v1/users', { data: { email, name: `OP162 ${stamp}`, roles: ['learner'], password: 'Op162@12345', mustChangePassword: false } }));
  await api.dispose();

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(fx.users.admin.email);
  await page.locator('#password').fill(fx.users.admin.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);

  // Users › Enrol in course
  await page.goto(adminUrl('/users'));
  await page.getByPlaceholder('Search').fill(email);
  const row = page.locator('tbody tr', { hasText: email });
  await expect(row).toHaveCount(1);
  await row.locator('.ck').click();
  await page.locator('.actions-dropdown-btn').click();
  await page.locator('.actions-menu__item', { hasText: 'Enrol in course' }).click();
  await page.locator('#bu-field').fill(title);
  await expect(page.locator('.picker-item', { hasText: title })).toBeVisible();

  // Courses list page
  await page.goto(adminUrl('/courses'));
  await expect(page.locator('tr', { hasText: title })).toHaveCount(1);
});
