// e2e-real/pdf-long-name.real.spec.ts: LF26, a long PDF file name in the lesson editor is cut
// with "…" (full name on hover) and never pushes the open button, Pages or File size out of
// the panel. Measured on a 1280 px wide window (the user's laptop size).
import { expect, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const LONG = `Employee Handbook ${'and Code of Conduct for every department '.repeat(3)}final version 2026.pdf`;

/** A small valid one-page PDF (offsets computed, so pdf.js needs no repair). */
function makePdf(): Buffer {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>'];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

test.use({ viewport: { width: 1280, height: 800 } });

test('LF26 a long PDF name is cut with "…" and the row stays inside the panel', async ({ page }) => {
  const A = fx.users.admin;
  const api = await signedInClient(A.email, A.password);
  const course = await (await api.post('/api/v1/admin/courses', { data: { title: `LF26 long name ${Date.now()}`, short_description: 'x' } })).json();
  const mod = await (await api.post(`/api/v1/admin/courses/${course.id}/modules`, { data: { title: 'Module' } })).json();
  const lesson = await (await api.post(`/api/v1/admin/modules/${mod.id}/lessons`, { data: { title: 'Handbook', content_type: 'pdf' } })).json();
  await api.dispose();

  // The lesson's PDF answer carries the long name; the file itself is a tiny real PDF.
  await page.route(`**/api/v1/admin/lessons/${lesson.id}/pdf`, (route) =>
    route.request().method() === 'GET'
      ? route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            lesson_id: lesson.id, pdf_url: '/api/v1/media/long-name-check/file.pdf', file_name: LONG,
            file_size_bytes: 2048, page_count: 1, auto_complete_on_last_page: false, min_pages_read: 0,
          }),
        })
      : route.fallback(),
  );
  await page.route('**/api/v1/media/long-name-check/file.pdf*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/pdf', body: makePdf() }),
  );

  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto(adminUrl(`/courses/${course.id}`));
  await page.locator('.lesson-name', { hasText: 'Handbook' }).first().click();

  const name = page.locator('.pdf-info__file-name');
  await expect(name).toHaveText(LONG);
  await expect(name).toHaveAttribute('title', LONG);

  const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
  const panel = await box('.pdf-source');
  const openBtn = await box('.pdf-info__open-btn');
  const fileSize = await box('.pdf-info__filesize');
  const meta = await box('.pdf-info__meta');
  for (const [what, b] of [['open button', openBtn], ['File size', fileSize], ['Pages box', meta]] as const) {
    expect(b.x + b.width, `${what} runs past the panel`).toBeLessThanOrEqual(panel.x + panel.width + 1);
  }
  // The name is cut (its text is wider than its box), not wrapped onto many lines.
  expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

  // The preview card title stays clear of the "PDF" badge, and the panel uses no internal words.
  // Where the title's text area ends (its box minus right padding) must be left of the badge.
  const textRight = await page.locator('.pdf-thumb__h').evaluate((el) => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight));
  const badge = await box('.pdf-thumb__corner');
  expect(textRight, 'card title runs under the PDF badge').toBeLessThanOrEqual(badge.x + 1);
  await expect(page.getByText('media server')).toHaveCount(0);
});
