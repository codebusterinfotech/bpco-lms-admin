// e2e-real/settings-due-certs-batch6.real.spec.ts: OP163 batch 6 (user 2026-12-05).
// OP178: Validity period 0 is refused with the agreed message in the Settings error line.
// OP197: turning certificates on when learners already completed asks first; Cancel keeps the switch
//        off, "Turn on and issue" saves it and queues their certificates.
// OP194: Users > Enrol in course shows the due date the course gives, and uses it; the manager
//        Enrol team wizard offers "Course default (N days)" and starts on it.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { adminUrl, fx, makeAdminManager, memberId, signedInClient, testCategoryId } from './fixtures';

const ok = async (res: { ok(): boolean; status(): number; text(): Promise<string>; json(): Promise<Record<string, unknown>> }) => {
  if (!res.ok()) throw new Error(`${res.status()} ${await res.text()}`);
  return res.json();
};
const DAY = 86_400_000;

/** A published one-text-lesson course; extra settings saved before publish. */
async function makeCourse(api: APIRequestContext, title: string, extra: Record<string, unknown> = {}): Promise<{ id: string; lessonId: string }> {
  const course = await ok(await api.post('/api/v1/admin/courses', { data: { category_id: await testCategoryId(api), title, short_description: 'Short' } }));
  const id = course['id'] as string;
  const mod = await ok(await api.post(`/api/v1/admin/courses/${id}/modules`, { data: { title: 'M' } }));
  const lesson = await ok(await api.post(`/api/v1/admin/modules/${mod['id']}/lessons`, { data: { title: 'Read', content_type: 'text' } }));
  await ok(await api.patch(`/api/v1/admin/lessons/${lesson['id']}/text`, { data: { content_html: '<p>Read me.</p>' } }));
  await ok(await api.patch(`/api/v1/admin/courses/${id}`, {
    data: { cover_image_url: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', ...extra },
  }));
  await ok(await api.post(`/api/v1/admin/courses/${id}/publish`));
  return { id, lessonId: lesson['id'] as string };
}

async function signIn(page: Page, A: { email: string; password: string } = fx.users.admin): Promise<void> {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function openSettings(page: Page, courseId: string): Promise<void> {
  await signIn(page);
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.tab', { hasText: 'Settings' }).click();
}

const saved = async (api: APIRequestContext, id: string) => (await ok(await api.get(`/api/v1/admin/courses/${id}`))) as Record<string, unknown>;

test('VA-01 OP178 Validity 0 is refused with the agreed message; 30 saves', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const { id } = await makeCourse(api, `OP178 validity ${Date.now()}`);
  await openSettings(page, id);
  const field = page.locator('#cst-validity-period-optional');
  await field.fill('0');
  await field.blur();
  await expect(page.locator('.settings-error')).toHaveText('Validity period must be at least 1 day. Leave it empty if a completion should never expire.');
  expect((await saved(api, id)).validity_period_days).toBeNull();
  await field.fill('30');
  const patched = page.waitForResponse((r) => r.url().includes(`/admin/courses/${id}`) && r.request().method() === 'PATCH');
  await field.blur();
  expect((await patched).ok()).toBe(true);
  expect((await saved(api, id)).validity_period_days).toBe(30);
  await expect(page.locator('.settings-error')).toHaveCount(0);
});

test('CO-02 OP197 certificates turned on after a learner completed: asks first, Cancel keeps it off, confirm issues', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const title = `OP197 later ${Date.now()}`;
  const { id, lessonId } = await makeCourse(api, title, { issues_certificate: false });
  await ok(await api.post('/api/v1/admin/enrolments', { data: { course_id: id, targets: { user_ids: [await memberId(api, fx.users.plain.email)] }, notify_in_app: false } }));
  // The plain learner completes it while certificates are off.
  const learner = await signedInClient(fx.users.plain.email, fx.users.plain.password);
  const mine = (await ok(await learner.get(`/api/v1/learner/my-courses?page_size=50&search=${encodeURIComponent(title)}`))) as { data: { enrolment_id: string; course: { title: string } }[] };
  const enrolmentId = mine.data.find((e) => e.course.title === title)!.enrolment_id;
  const base = `/api/v1/learner/courses/${enrolmentId}/lessons/${lessonId}`;
  await ok(await learner.get(base));
  expect((await learner.patch(`${base}/position`, { data: { scrolled_to_bottom: true } })).status()).toBe(200);
  await ok(await learner.post(`${base}/complete`, { data: {} }));
  const certState = async () => ((await ok(await learner.get(`/api/v1/learner/enrolments/${enrolmentId}/completion-summary`))) as { certificate: { state: string } }).certificate.state;
  expect(await certState()).toBe('none');

  await openSettings(page, id);
  const toggle = page.locator('#set-certificate label.toggle');
  const box = page.locator('#set-certificate input[type="checkbox"]');
  const dialog = page.locator('.p-confirmdialog');
  await expect(box).not.toBeChecked();

  await toggle.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Issue certificates to learners who already completed?');
  await expect(dialog).toContainText('1 learner completed this course while certificates were off. Turning certificates on issues a certificate to each of them now, and each gets a "Certificate earned" notice. Their certificate expires on the same day as their completion, as set by Validity period.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(box).not.toBeChecked();
  expect((await saved(api, id)).issues_certificate).toBe(false);

  await toggle.click();
  const patched = page.waitForResponse((r) => r.url().includes(`/admin/courses/${id}`) && r.request().method() === 'PATCH');
  await dialog.getByRole('button', { name: 'Turn on and issue' }).click();
  expect((await patched).ok()).toBe(true);
  await expect(box).toBeChecked();
  expect((await saved(api, id)).issues_certificate).toBe(true);
  // The seeded workspace has no signatory: the certificate now waits ("being prepared").
  await expect.poll(certState).toBe('preparing');
});

test('DU-03 OP194 Users > Enrol in course shows and gives the course default due date', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const stamp = Date.now();
  const title = `OP194 users ${stamp}`;
  const { id } = await makeCourse(api, title, { default_due_date_offset_days: 14 });
  const email = `due.${stamp}@e2eco.test`;
  const person = await ok(await api.post('/api/v1/users', { data: { email, name: `Due ${stamp}`, roles: ['learner'], password: 'Due@12345', mustChangePassword: false } }));

  await signIn(page);
  await page.goto(adminUrl('/users'));
  await page.getByPlaceholder('Search').fill(email);
  const row = page.locator('tbody tr', { hasText: email });
  await expect(row).toHaveCount(1);
  await row.locator('.ck').click();
  await page.locator('.actions-dropdown-btn').click();
  await page.locator('.actions-menu__item', { hasText: 'Enrol in course' }).click();
  await page.locator('#bu-field').fill(title);
  await page.locator('.picker-item', { hasText: title }).click();
  await expect(page.getByTestId('bulk-enrol-due')).toHaveText('Due date: 14 days after enrolment (course default).');
  await page.getByRole('button', { name: `Enrol in ${title}` }).click();
  await expect(page.getByTestId('bulk-enrol-due')).toHaveCount(0);

  const list = (await ok(await api.get(`/api/v1/admin/courses/${id}/enrolments`))) as { data?: { user: { id: string }; due_date: string | null; enrolled_at: string }[]; items?: unknown[] };
  const rows = (list.data ?? list.items ?? []) as { user?: { id: string }; user_id?: string; due_date: string | null; enrolled_at: string }[];
  const mineRow = rows.find((r) => (r.user?.id ?? r.user_id) === person['id']);
  expect(mineRow?.due_date).toBeTruthy();
  expect(Math.round((new Date(mineRow!.due_date!).getTime() - new Date(mineRow!.enrolled_at).getTime()) / DAY)).toBe(14);
});

test('DU-04 OP194 Enrol team wizard offers "Course default (N days)" and starts on it; a course without one starts on No due date', async ({ page }) => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const stamp = Date.now();
  const withDefault = `OP194 wizard ${stamp}`;
  const without = `OP194 nodefault ${stamp}`;
  await makeCourse(api, withDefault, { default_due_date_offset_days: 21 });
  await makeCourse(api, without);

  await signIn(page, await makeAdminManager('du04')); // OP221: Enrol team is for managers
  await page.goto(adminUrl('/enrol/team'));
  const pickAndNext = async (title: string) => {
    await page.getByPlaceholder('Search courses by title').fill(title);
    await page.locator('.course-card', { hasText: title }).click();
    await page.getByRole('button', { name: /Next: Select reports/ }).click();
  };
  await pickAndNext(withDefault);
  const chip = page.getByTestId('due-chip-default');
  await expect(chip).toHaveText('Course default (21 days)');
  await expect(chip).toHaveClass(/due-quick-chip--active/);
  await expect(page.locator('.due-quick-chip', { hasText: 'No due date' })).not.toHaveClass(/due-quick-chip--active/);

  await page.getByRole('button', { name: 'Back' }).click();
  await page.locator('.course-card', { hasText: withDefault }).click(); // unpick
  await pickAndNext(without);
  await expect(page.getByTestId('due-chip-default')).toHaveCount(0);
  await expect(page.locator('.due-quick-chip', { hasText: 'No due date' })).toHaveClass(/due-quick-chip--active/);
});
