// e2e-real/lesson-media-length.real.spec.ts: LF28, a video/audio lesson's length comes from the
// file: the builder card and Lesson settings show the real clip length, read-only, with a hint.
// Other lesson types keep the typed "Estimated time". The clip length (22 s) is faked on the tree
// and the video answers, because tests cannot upload to the video service.
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

test('LF28 video length is shown from the file and is read-only; a text lesson keeps the typed estimate', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: `LF28 lengths ${Date.now()}`, short_description: 'x' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Lengths' } })).json();
  const clip = await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Clip', content_type: 'video' } })).json();
  await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Read', content_type: 'text' } })).json();
  await api.patch(`/api/v1/admin/lessons/${clip.id}`, { data: { estimated_duration_minutes: 1 } }); // typed 1 min, as on DEV
  await api.dispose();

  await page.route(`**/api/v1/admin/courses/${course.id}/tree`, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    for (const m of body.modules) for (const l of m.lessons) if (l.id === clip.id) l.media_duration_seconds = 22;
    await route.fulfill({ response: res, json: body });
  });
  await page.route(`**/api/v1/admin/lessons/${clip.id}/video`, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({ json: { lesson_id: clip.id, video_provider: 'local', video_url: '', file_size_bytes: 1, duration_seconds: 22, processing_status: 'ready', min_watch_percent: 90 } })
      : route.fallback(),
  );

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course.id}`));

  // Module view: the video's card shows the clip length, not the typed "1 min".
  await page.locator('.module-row', { hasText: 'Lengths' }).first().click();
  const card = page.locator('.lesson-card', { hasText: 'Clip' });
  await expect(card).toContainText('22 sec');
  await expect(card).not.toContainText('1 min');

  // Video lesson: read-only length with the hint, no number box.
  await page.locator('.lesson-name', { hasText: 'Clip' }).first().click();
  const tile = page.locator('.settings-tile', { hasText: 'Estimated time' });
  await expect(tile.getByTestId('media-length')).toHaveText('22 sec');
  await expect(tile).toContainText("Taken from the video's length.");
  await expect(tile.locator('input')).toHaveCount(0);

  // Text lesson: the typed estimate stays editable.
  await page.locator('.lesson-name', { hasText: 'Read' }).first().click();
  await expect(page.locator('.settings-tile', { hasText: 'Estimated time' }).locator('input.input-mini')).toBeVisible();
});
