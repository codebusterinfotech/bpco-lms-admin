// e2e-real/image-size-help.real.spec.ts: LF50, every image upload says the size to use and how
// learners really see it (measured on the learner app, desktop / tablet / phone, 2026-11-09):
// the cover is cropped (wide strip on cards, small square on Home and phones); the square
// thumbnail fills the small square tiles; the audio cover is a small square; gallery images sit
// in a 4:3 frame (edges cut off) and open whole when tapped.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = fx.users.admin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};
/** A course with one lesson of the given type; returns ids. */
async function lessonOf(type: 'audio' | 'image_gallery', title: string) {
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Image help' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Module' } })).json();
  const lesson = await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Media', content_type: type } })).json();
  await api.dispose();
  return { courseId: course.id as string, lessonId: lesson.id as string };
}
const tip = async (page: Page, label: string) => {
  // The tip opens on hover / focus (a click toggles it).
  await page.getByRole('button', { name: `Help: ${label}` }).hover();
  return page.getByRole('tooltip').filter({ visible: true });
};

test.describe('Image size help (LF50)', () => {
  test('course cover and square thumbnail say the size and how learners see them', async ({ page }) => {
    const { courseId } = await lessonOf('audio', `LF50 cover ${Date.now()}`);
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    await page.locator('.basics-row').click(); // Content tab: Course basics

    // OP195 (batch 9): WebP is accepted and the size is advice, not checked.
    await expect(page.getByText('Best 16:9, at least 1280 × 720 px · JPG, PNG or WebP · up to 5 MB')).toBeVisible();
    await expect(await tip(page, 'About the cover image')).toHaveText(
      'Learners see the cover cropped: a wide strip on course cards and a small square on Home and on phones. Keep the main subject and any text in the centre. For the small squares, add a square thumbnail below.',
    );
    await page.mouse.move(0, 0);

    await expect(page.getByText('optional — used in the small square tiles')).toBeVisible();
    await expect(page.getByText('cards, lists & certificates')).toHaveCount(0);
    await expect(page.getByText('Best 1:1 square, at least 400 × 400 px · JPG, PNG or WebP · up to 5 MB')).toBeVisible();
    await expect(await tip(page, 'About the square thumbnail')).toHaveText(
      'Used in the small square tiles on the learner Home page and on the course page on phones. If empty, the cover is cut to a square.',
    );
  });

  test('audio cover says square, the size and that it shows as a small square', async ({ page }) => {
    const { courseId, lessonId } = await lessonOf('audio', `LF50 audio ${Date.now()}`);
    // The cover upload shows once the lesson has its audio; the audio itself is not under test.
    await page.route(`**/api/v1/admin/lessons/${lessonId}/audio`, (r) =>
      r.request().method() === 'GET'
        ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
            audio_url: '/x.mp3', file_name: 'talk.mp3', file_size_bytes: 1000, file_format: 'mp3',
            duration_seconds: 60, min_listen_percent: 0, thumbnail_url: null,
          }) })
        : r.fallback(),
    );
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    await page.locator('.lesson-name', { hasText: 'Media' }).first().click();
    // OP184 (batch 9): WebP is accepted.
    await expect(page.getByText('Best square, at least 400 × 400 px · JPG, PNG or WebP · up to 5 MB · shown as a small square on the player, on computers and phones.')).toBeVisible();
  });

  test('gallery says 4:3 and that the edges are cut off; the old "shown as uploaded" text is gone', async ({ page }) => {
    const { courseId } = await lessonOf('image_gallery', `LF50 gallery ${Date.now()}`);
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    await page.locator('.lesson-name', { hasText: 'Media' }).first().click();
    await expect(page.getByText('JPG, PNG, WebP or GIF · up to 10 MB each · best 4:3, at least 1200 × 900 px')).toBeVisible();
    await expect(await tip(page, 'How gallery images show')).toHaveText(
      // OP79 added the delete rule to this tooltip (OP107).
      'Learners see each image in a 4:3 frame, so the edges of wider or taller images are cut off. They can tap an image to see all of it. When you remove an image, its file is removed from storage after 7 days.',
    );
    await expect(page.getByText('Each image is shown as uploaded')).toHaveCount(0);
  });
});
