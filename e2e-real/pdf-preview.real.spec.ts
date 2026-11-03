// e2e-real/pdf-preview.real.spec.ts — LF31 / DEC-77: the lesson editor shows a PDF in a
// preview window inside the app (never a new tab, no download), and a link that has run
// out is renewed quietly (SEC61 / DEC-76). Real sign-in, course and lesson; the PDF answers
// are faked per state so renewal and failure can be shown on purpose.
import { expect, Page, test } from '@playwright/test';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { adminUrl, fx, signedInClient } from './fixtures';

/** An admin of this suite's own (no 2FA), so the run order of other suites does not matter. */
const A = { email: `lf31-${Date.now()}@e2eco.test`, password: 'Lf31@12345' };

test.beforeAll(async () => {
  const api = await signedInClient(fx.users.admin.email, fx.users.admin.password);
  const made = await api.post('/api/v1/users', { data: { email: A.email, name: 'Preview Admin', roles: ['tenant_admin'], password: A.password, mustChangePassword: false } });
  expect(made.ok()).toBe(true);
  await api.dispose();
});

/** A small valid PDF with `pages` blank pages (offsets computed, so pdf.js needs no repair). */
function makePdf(pages: number): Buffer {
  const objs: string[] = [];
  const kids = Array.from({ length: pages }, (_, i) => `${3 + i} 0 R`).join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`);
  for (let i = 0; i < pages; i++) objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>');
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

/** A real course with one PDF lesson; returns its ids. */
async function pdfLesson(title: string): Promise<{ courseId: string; lessonId: string }> {
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { title, short_description: 'Preview check' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Module' } })).json();
  const lesson = await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Handbook', content_type: 'pdf' } })).json();
  await api.dispose();
  return { courseId: course.id, lessonId: lesson.id };
}

/**
 * Fakes the lesson's PDF: every content fetch gives a fresh link (`?sig=N`, as the signed
 * links do); `file` answers each file request in order (true = the PDF, false = refused).
 */
async function fakePdf(page: Page, lessonId: string, file: (n: number) => boolean) {
  let sig = 0;
  let asked = 0;
  await page.route(`**/api/v1/admin/lessons/${lessonId}/pdf`, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            lesson_id: lessonId, pdf_url: `/api/v1/media/preview-check/handbook.pdf?sig=${++sig}`, file_name: 'Handbook.pdf',
            file_size_bytes: 2048, page_count: 3, auto_complete_on_last_page: false, min_pages_read: 0,
          }),
        })
      : route.fallback(),
  );
  await page.route('**/api/v1/media/preview-check/handbook.pdf*', (route) =>
    file(++asked)
      ? route.fulfill({ status: 200, contentType: 'application/pdf', body: makePdf(3) })
      : route.fulfill({ status: 403, body: 'refused' }),
  );
}

async function openPreview(page: Page, courseId: string) {
  await page.goto(adminUrl(`/courses/${courseId}`));
  await page.locator('.lesson-name', { hasText: 'Handbook' }).first().click();
  await page.getByRole('button', { name: 'Preview PDF' }).click();
  return page.getByRole('dialog', { name: 'Preview of Handbook.pdf' });
}

test.describe('Lesson editor PDF preview (LF31, DEC-77)', () => {
  test('opens inside the app with all pages; a run-out link is renewed; Esc closes', async ({ page }) => {
    const { courseId, lessonId } = await pdfLesson('PDF preview renew');
    await fakePdf(page, lessonId, (n) => n > 1); // the first link has run out
    await signIn(page);
    const dialog = await openPreview(page, courseId);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('canvas')).toHaveCount(3);
    // Page 1 really paints (a painted canvas gets its CSS size from the render).
    await expect.poll(() => dialog.locator('canvas').first().evaluate((c) => (c as HTMLCanvasElement).style.width), { timeout: 15_000 }).not.toBe('');
    await expect(dialog).toContainText('Page 1 of 3');
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    // No right-click menu on the pages, and no link to the file anywhere.
    const blocked = await dialog.locator('canvas').first().evaluate((el) => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    });
    expect(blocked).toBe(true);
    await expect(page.locator('a[href*="handbook.pdf"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('a link that keeps failing shows the message, never a download', async ({ page }) => {
    const { courseId, lessonId } = await pdfLesson('PDF preview fail');
    await fakePdf(page, lessonId, () => false);
    await signIn(page);
    const dialog = await openPreview(page, courseId);
    await expect(dialog.getByRole('alert')).toHaveText('This PDF could not be shown. Please reload the page.', { timeout: 15_000 });
    await expect(page.locator('a[href*="handbook.pdf"], a[download]')).toHaveCount(0);
  });

  test('a double click on Preview opens one window', async ({ page }) => {
    const { courseId, lessonId } = await pdfLesson('PDF preview double');
    await fakePdf(page, lessonId, () => true);
    await signIn(page);
    await page.goto(adminUrl(`/courses/${courseId}`));
    await page.locator('.lesson-name', { hasText: 'Handbook' }).first().click();
    await page.getByRole('button', { name: 'Preview PDF' }).dblclick();
    await expect(page.getByRole('dialog', { name: 'Preview of Handbook.pdf' })).toHaveCount(1);
  });

  test('the editor has no link that opens or downloads a lesson file in a tab', () => {
    const template = readFileSync(resolve(__dirname, '../src/app/features/courses/lesson-editor/lesson-editor.component.html'), 'utf-8');
    expect(template).not.toMatch(/<a [^>]*\[href\]="(pdfUrl|audioUrl|videoUrl)\(\)"/);
    expect(template).not.toContain('Download original');
  });
});
