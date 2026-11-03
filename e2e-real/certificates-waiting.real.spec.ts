// e2e-real/certificates-waiting.real.spec.ts — LF6 (DEC-69): the Certificates page tells
// the admin when certificates are waiting for a signatory, while they are issued, and when
// some failed on our side. Real sign-in and page; the certificate answers are faked per
// state so each notice can be shown on purpose (the API side is covered by
// elevity-hub-api certificate-requests.e2e-spec.ts).
import { expect, Page, Route, test } from '@playwright/test';
import { adminUrl, fx, signedInClient } from './fixtures';

const A = fx.users.admin;

const signIn = async (page: Page) => {
  await page.goto(adminUrl('/login'));
  await page.getByLabel('Email address').fill(A.email);
  await page.locator('#password').fill(A.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(adminUrl('/'));
};

const SIG = {
  id: '11111111-1111-1111-1111-111111111111', full_name: 'Priya Shah', designation: 'Director', has_signature: false,
  signature_url: null, is_default: false, archived_at: null, referenced_by_courses_count: 0, issued_certificates_count: 0,
};
const json = (route: Route, body: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

/** Fakes the signatory list (with / without a default) and the summary answers, in order. */
async function fake(page: Page, opts: { signatories: unknown[]; summaries: Array<{ waiting: number; failed: number; issuing: boolean } | 'error'> }) {
  const summaries = [...opts.summaries];
  // The template names the current default too; other suites (branding-ui) create a real one.
  const def = (opts.signatories as Array<typeof SIG>).find((s) => s.is_default) ?? null;
  await page.route('**/api/v1/admin/certificate-templates', (route) =>
    route.request().method() === 'GET'
      ? json(route, {
          id: 't1', title: 'Certificate of Completion', subtitle: 'for successfully completing', secondary_line: null,
          default_signatory: def ? { id: def.id, full_name: def.full_name, designation: def.designation, has_signature: false } : null,
          logo_url: null, primary_color_hex: '#0F172A', version: 1, preview_url_hint: '', updated_at: null,
        })
      : route.fallback(),
  );
  await page.route('**/api/v1/admin/certificate-signatories*', (route) =>
    route.request().method() === 'GET' ? json(route, { signatories: opts.signatories }) : route.continue(),
  );
  await page.route('**/api/v1/admin/certificate-requests/summary', (route) => {
    const next = summaries.length > 1 ? summaries.shift()! : summaries[0];
    return next === 'error' ? route.fulfill({ status: 500, body: '{}' }) : json(route, next);
  });
}

test.describe('Certificates waiting notice (LF6)', () => {
  test('A3 no signatory and 12 waiting: count and Add signatory, which opens the window with Default ticked', async ({ page }) => {
    await fake(page, { signatories: [], summaries: [{ waiting: 12, failed: 0, issuing: false }] });
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await expect(page.getByText('12 certificates are waiting:')).toBeVisible();
    await expect(page.getByText('Configure a default signatory to start issuing')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add signatory' }).first().click();
    await expect(page.getByLabel('Set as default signatory')).toBeChecked();
  });

  test('A3b signatories but no default: Choose default points at the picker', async ({ page }) => {
    await fake(page, { signatories: [SIG], summaries: [{ waiting: 1, failed: 0, issuing: false }] });
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await expect(page.getByText('1 certificate is waiting:')).toBeVisible();
    await page.getByRole('button', { name: 'Choose default' }).click();
    await expect(page.locator('select').first()).toBeFocused();
  });

  test('A4 issuing, then the toast with how many were issued', async ({ page }) => {
    // Still issuing until the banner has been seen, then done (the page checks every few seconds).
    let done = false;
    await fake(page, { signatories: [{ ...SIG, is_default: true }], summaries: [{ waiting: 3, failed: 0, issuing: true }] });
    await page.route('**/api/v1/admin/certificate-requests/summary', (route) =>
      json(route, done ? { waiting: 0, failed: 0, issuing: false } : { waiting: 3, failed: 0, issuing: true }),
    );
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await expect(page.getByText('Issuing 3 waiting certificates…')).toBeVisible();
    done = true;
    await expect(page.getByText('3 certificates issued')).toBeVisible();
    await expect(page.getByText('Learners have been notified.')).toBeVisible();
    await expect(page.getByText(/Issuing .* waiting/)).toHaveCount(0);
  });

  test('A5 failed on our side: neutral notice, no button', async ({ page }) => {
    await fake(page, { signatories: [{ ...SIG, is_default: true }], summaries: [{ waiting: 0, failed: 2, issuing: false }] });
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    const notice = page.locator('.banner--neutral');
    await expect(notice).toContainText('2 certificates could not be issued');
    await expect(notice).toContainText('no action is needed from you');
    await expect(notice.getByRole('button')).toHaveCount(0);
  });

  test('A6 / A7 nothing waiting, or the count fails: no notice, the page works', async ({ page }) => {
    await fake(page, { signatories: [{ ...SIG, is_default: true }], summaries: ['error'] });
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await expect(page.getByRole('heading', { name: 'Certificates', exact: true })).toBeVisible();
    await expect(page.locator('.banner')).toHaveCount(0);
  });

  test('image refused after the signatory is saved: one message, the window edits it, a retry adds no second copy', async ({ page }) => {
    await fake(page, { signatories: [], summaries: [{ waiting: 0, failed: 0, issuing: false }] });
    let creates = 0;
    let uploads = 0;
    await page.route('**/api/v1/admin/certificate-signatories', (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      creates += 1;
      return json(route, { ...SIG, full_name: 'Asha Rao', is_default: true });
    });
    await page.route(`**/api/v1/admin/certificate-signatories/${SIG.id}`, (route) =>
      route.request().method() === 'PATCH' ? json(route, { ...SIG, full_name: 'Asha Rao', is_default: true }) : route.fallback(),
    );
    await page.route(`**/api/v1/admin/certificate-signatories/${SIG.id}/signature`, (route) => {
      uploads += 1;
      return uploads === 1
        ? route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { code: 'signature_dimensions_exceeded', message: 'Signature must be at most 800×400 px.' } }) })
        : json(route, { id: SIG.id, signature_url: '/x.png', uploaded_at: new Date().toISOString() });
    });

    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await page.getByRole('button', { name: 'Add signatory' }).first().click();
    await page.getByPlaceholder('e.g. Ananya Rao').fill('Asha Rao');
    await page.getByPlaceholder('e.g. Chief Learning Officer').fill('Director');
    await page.locator('input[type=file]').setInputFiles({ name: 'sig.png', mimeType: 'image/png', buffer: PNG_1PX });
    await page.locator('.modal__footer').getByRole('button', { name: 'Add signatory' }).click();

    await expect(page.getByTestId('signature-partial-error')).toHaveText(
      'Signatory added, but the signature image could not be uploaded: Signature must be at most 800×400 px. Try again or close.',
    );
    await expect(page.getByText('Edit signatory')).toBeVisible();
    await expect(page.getByText('Invalid request')).toHaveCount(0); // no second (global) toast
    await expect(page.getByText('Save failed')).toHaveCount(0);

    await page.locator('.modal__footer').getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Signatory updated')).toBeVisible();
    expect(creates).toBe(1);
    expect(uploads).toBe(2);
  });

  test('a new signatory with an image that uploads fine says "Signatory added", not "updated"', async ({ page }) => {
    await fake(page, { signatories: [], summaries: [{ waiting: 0, failed: 0, issuing: false }] });
    await page.route('**/api/v1/admin/certificate-signatories', (route) =>
      route.request().method() === 'POST' ? json(route, { ...SIG, full_name: 'Asha Rao', is_default: true }) : route.fallback(),
    );
    await page.route(`**/api/v1/admin/certificate-signatories/${SIG.id}/signature`, (route) =>
      json(route, { id: SIG.id, signature_url: '/x.png', uploaded_at: new Date().toISOString() }),
    );
    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await page.getByRole('button', { name: 'Add signatory' }).first().click();
    await page.getByPlaceholder('e.g. Ananya Rao').fill('Asha Rao');
    await page.getByPlaceholder('e.g. Chief Learning Officer').fill('Director');
    await page.locator('input[type=file]').setInputFiles({ name: 'sig.png', mimeType: 'image/png', buffer: PNG_1PX });
    await page.locator('.modal__footer').getByRole('button', { name: 'Add signatory' }).click();
    await expect(page.getByText('Signatory added')).toBeVisible();
    await expect(page.getByText('Signatory updated')).toHaveCount(0);
  });

  test('Archive asks in a confirm window and archives the signatory (real API)', async ({ page }) => {
    const name = `Archive Me ${Date.now()}`;
    const api = await signedInClient(A.email, A.password);
    const res = await api.post('/api/v1/admin/certificate-signatories', { data: { full_name: name, designation: 'Temp' } });
    expect(res.ok()).toBe(true);
    await api.dispose();

    await signIn(page);
    await page.goto(adminUrl('/settings/certificates'));
    await page.getByRole('button', { name: `Options for ${name}` }).click();
    await page.getByRole('button', { name: 'Archive', exact: true }).click();
    const dialog = page.locator('.p-confirmdialog');
    await expect(dialog).toContainText(`Archive ${name}?`);
    await dialog.getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByText('Signatory archived')).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);
  });
});

/** A valid 1×1 PNG. */
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
