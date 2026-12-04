// e2e-real/completion-card.real.spec.ts: OP164 to OP167 (batch 2, DEC-218 Q2+Q3).
// Every lesson type except Quiz has one Completion switch. On (the default) = the type's
// rule; Off = the lesson completes when the learner opens it. The switch is saved on the
// lesson and still shows Off after a reload; the help text says what On and Off mean.
// The builder's old "Completion mode" dropdown is gone. Real sign-in, course and lessons;
// the media files (video, audio, PDF, gallery) are faked so no upload is needed.
import { expect, Page, test } from '@playwright/test';
import { adminUrl, fx, signedInClient, testCategoryId } from './fixtures';

const A = { email: `op164-${Date.now()}@e2eco.test`, password: 'Op164@12345' };
/** Start of every Off text; Link adds "the lesson page, even if they never click the link". */
const OFF = 'Off: the lesson is marked complete as soon as the learner opens';

/** Per type: the lesson title, the On help text (start), and the faked content reply. */
const TYPES: { type: string; title: string; on: string; fake?: (lessonId: string) => object }[] = [
  {
    type: 'video', title: 'A video', on: 'On: the learner must watch at least the percentage below, then press Mark complete.',
    fake: (id) => ({ lesson_id: id, video_provider: 'local', video_url: '/api/v1/media/op164/v.mp4', file_size_bytes: 1, duration_seconds: 60, processing_status: 'ready', min_watch_percent: 90, size_confirmed: true }),
  },
  {
    type: 'audio', title: 'An audio', on: 'On: the learner must listen to at least the percentage below, then press Mark complete.',
    fake: (id) => ({ lesson_id: id, audio_url: '/api/v1/media/op164/a.mp3', file_name: 'a.mp3', file_size_bytes: 1, file_format: 'mp3', duration_seconds: 60, min_listen_percent: 90, thumbnail_url: null }),
  },
  { type: 'youtube', title: 'A YouTube', on: "On: the learner must watch at least the percentage below, then press Mark complete. If a learner's browser blocks YouTube tracking, they cannot complete this lesson until they allow it. Turn this Off if that is a problem." }, // OP181
  {
    type: 'pdf', title: 'A PDF', on: 'On: the lesson completes by itself when the learner reaches the page below.',
    fake: (id) => ({ lesson_id: id, pdf_url: '/api/v1/media/op164/p.pdf', file_name: 'p.pdf', file_size_bytes: 1, page_count: 5, auto_complete_on_last_page: true, min_pages_read: null }),
  },
  {
    type: 'image_gallery', title: 'A gallery', on: 'On: the learner must view the number of images below, then press Mark complete.',
    fake: (id) => ({
      lesson_id: id, image_count: 2, max_images: 50, min_images_viewed: null,
      images: [0, 1].map((i) => ({ id: `00000000-0000-4000-8000-00000000000${i}`, image_url: `/api/v1/media/op164/i${i}.png`, file_name: `i${i}.png`, file_size_bytes: 1, caption: null, sort_order: i, width: 4, height: 3 })),
    }),
  },
  { type: 'text', title: 'A text', on: 'On: the lesson completes by itself when the learner scrolls to the end of the article.' },
  { type: 'external_link', title: 'A link', on: 'On: the lesson completes by itself when the learner clicks the link button. Opening the lesson page alone is not enough.' },
];
const ROUTE: Record<string, string> = { video: 'video', audio: 'audio', pdf: 'pdf', image_gallery: 'gallery' };

let courseId = '';
let modId = '';
const ids: Record<string, string> = {};

test.beforeAll(async () => {
  const boss = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  expect((await boss.post('/api/v1/users', { data: { email: A.email, name: 'Completion Admin', roles: ['tenant_admin'], password: A.password, mustChangePassword: false } })).ok()).toBe(true);
  await boss.dispose();
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title: 'Completion switch', short_description: 'OP164 check' } })).json();
  courseId = course.id;
  const mod = await (await api.post(`/api/v1/admin/courses/${courseId}/modules`, { data: { title: 'Module' } })).json();
  modId = mod.id;
  for (const t of TYPES) {
    ids[t.type] = (await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: t.title, content_type: t.type } })).json()).id;
  }
  await api.put(`/api/v1/admin/lessons/${ids['youtube']}/youtube`, { data: { youtube_url: 'https://youtu.be/abcdefghijk' } });
  await api.put(`/api/v1/admin/lessons/${ids['external_link']}/external-link`, { data: { external_url: 'https://example.com', button_label: 'Open' } });
  await api.dispose();
});

async function signIn(page: Page) {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
}

async function fakeMedia(page: Page) {
  for (const t of TYPES) {
    if (!t.fake) continue;
    const id = ids[t.type];
    await page.route(`**/api/v1/admin/lessons/${id}/${ROUTE[t.type]}`, (r) =>
      r.request().method() === 'GET' ? r.fulfill({ json: t.fake!(id) }) : r.fallback(),
    );
  }
  await page.route('**/api/v1/media/op164/**', (r) => r.fulfill({ status: 404, body: '' }));
}

async function openLesson(page: Page, title: string) {
  await page.locator('.lesson-name', { hasText: title }).first().click();
  return page.getByTestId('completion-card');
}

test.describe('Lesson Completion switch (OP164 to OP167)', () => {
  test('every type: starts On with its rule; Off is saved, explained, and still Off after a reload', async ({ page }) => {
    await fakeMedia(page);
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    for (const t of TYPES) {
      const card = await openLesson(page, t.title);
      const sw = card.getByRole('checkbox', { name: 'Completion rule' });
      await expect(sw, t.type).toBeChecked();
      await expect(card.getByText(t.on), t.type).toBeVisible();
      const saved = page.waitForResponse((r) => r.url().endsWith(`/admin/lessons/${ids[t.type]}`) && r.request().method() === 'PATCH');
      await card.locator('label.toggle').click();
      expect((await saved).status(), t.type).toBe(200);
      await expect(card.getByText(OFF), t.type).toBeVisible();
      if (t.type === 'external_link') await expect(card.getByText('even if they never click the link')).toBeVisible();
    }
    // The help line on how to ask for a quiz pass.
    await expect(page.getByTestId('completion-card').getByText('Need a quiz pass before the learner moves on?')).toBeVisible();
    await page.reload();
    for (const t of TYPES) {
      const card = await openLesson(page, t.title);
      await expect(card.getByRole('checkbox', { name: 'Completion rule' }), t.type).not.toBeChecked();
      await expect(card.getByText(OFF), t.type).toBeVisible();
    }
  });

  test('a quiz lesson has no switch, and the builder has no "Completion mode" dropdown', async ({ page }) => {
    const api = await signedInClient(A.email, A.password);
    await api.post(`/api/v1/admin/modules/${modId}/lessons`, { data: { title: 'A quiz', content_type: 'quiz' } });
    await api.dispose();
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    await page.locator('.lesson-name', { hasText: 'A text' }).first().click();
    await expect(page.getByTestId('completion-card')).toBeVisible();
    await expect(page.getByText('Completion mode')).toHaveCount(0);
    await page.locator('.lesson-name', { hasText: 'A quiz' }).first().click();
    await expect(page.getByTestId('completion-card')).toHaveCount(0);
  });

  test('a save that fails puts the switch back and says so', async ({ page }) => {
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    await page.route(`**/api/v1/admin/lessons/${ids['text']}`, (r) =>
      r.request().method() === 'PATCH' ? r.fulfill({ status: 500, json: { error: { code: 'x', message: 'Could not save.' } } }) : r.fallback(),
    );
    const card = await openLesson(page, 'A text');
    const sw = card.getByRole('checkbox', { name: 'Completion rule' });
    await expect(sw).toBeEnabled(); // loaded
    const before = await sw.isChecked();
    await card.locator('label.toggle').click();
    await expect(sw).toBeChecked({ checked: before });
    await expect(page.getByText(/Could not (save|update) the completion rule/)).toBeVisible();
  });
});
