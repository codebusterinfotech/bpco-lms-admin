// e2e-real/replace-upload-progress.real.spec.ts: LF62. Replacing a lesson's file shows the upload:
// the button says "Uploading N%", a line with a bar says the new file is uploading and the current
// one stays until then, and the video's "Ready to play" line is hidden meanwhile. The PDF lesson is
// real; the video lesson's "ready" state is faked (local video uploads go to Bunny), and both
// uploads are held back so the in-between state can be seen.
import { expect, Page, test } from '@playwright/test';
import { readFileSync } from 'fs';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;
const PDF = 'E:/Projects/Elevityhub/Sample data/SV2 Group-2 Prashno Eng Most IMP Practice Paper - Question.pdf';
const hold = (ms: number) => new Promise((r) => setTimeout(r, ms));

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};
const lessonOf = async (type: 'pdf' | 'video') => {
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { title: `LF62 ${type} ${Date.now()}`, short_description: 'x' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'M' } })).json();
  const lesson = await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Media', content_type: type } })).json();
  if (type === 'pdf') {
    const up = await api.post(`/api/v1/admin/lessons/${lesson.id}/pdf`, {
      multipart: { file: { name: 'first.pdf', mimeType: 'application/pdf', buffer: readFileSync(PDF) } },
    });
    expect(up.ok()).toBe(true);
  }
  await api.dispose();
  return { courseId: course.id as string, lessonId: lesson.id as string };
};
const openLesson = async (page: Page, courseId: string) => {
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.lesson-name', { hasText: 'Media' }).first().click();
};

test.describe('Replacing a file shows the upload (LF62)', () => {
  test('PDF: percent on the button and a progress line while the new file uploads', async ({ page }) => {
    const { courseId, lessonId } = await lessonOf('pdf');
    await page.route(`**/api/v1/admin/lessons/${lessonId}/pdf`, async (r) => {
      if (r.request().method() !== 'POST') return r.fallback();
      await hold(4000);
      return r.continue();
    });
    await signIn(page);
    await openLesson(page, courseId);
    await expect(page.getByRole('button', { name: /Replace…/ })).toBeVisible();
    await page.locator('input[type=file][accept*="pdf"]').setInputFiles(PDF);

    const line = page.getByTestId('replace-progress');
    await expect(line).toContainText(/Uploading new PDF(, \d+%)?\. The current PDF stays until the new one has uploaded\./);
    await expect(line.locator('.upload-bar')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Uploading( \d+%)?$/ })).toBeDisabled();
    await expect(line).toHaveCount(0, { timeout: 20_000 }); // gone once the upload is done
  });

  test('video: the progress line shows and "Ready to play" is hidden while the new video uploads', async ({ page }) => {
    const { courseId, lessonId } = await lessonOf('video');
    await page.route(`**/api/v1/admin/lessons/${lessonId}/video`, (r) =>
      r.request().method() === 'GET'
        ? r.fulfill({ json: { lesson_id: lessonId, video_provider: 'bunny', video_url: 'https://iframe.mediadelivery.net/embed/1/abc', file_size_bytes: 1000, duration_seconds: 60, processing_status: 'ready', min_watch_percent: 0 } })
        : r.fallback(),
    );
    await page.route(`**/api/v1/admin/lessons/${lessonId}/video/encode-status`, (r) => r.fulfill({ json: { encoding: false, progress: 100, state: 'ready' } }));
    await page.route(`**/api/v1/admin/lessons/${lessonId}/video/tus-ticket`, async (r) => { await hold(5000); await r.fulfill({ status: 503, json: { code: 'x', message: 'held' } }); });
    await page.route(`**/iframe.mediadelivery.net/**`, (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' }));
    await signIn(page);
    await openLesson(page, courseId);
    await expect(page.getByText('Ready to play.')).toBeVisible();

    await page.locator('input[type=file][accept*="video"]').setInputFiles({ name: 'new.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2048) });
    await expect(page.getByTestId('replace-progress')).toContainText('Uploading new video');
    await expect(page.getByTestId('replace-progress')).toContainText('The current video stays until the new one has uploaded.');
    await expect(page.getByText('Ready to play.')).toHaveCount(0);
  });
});
