// e2e-real/lesson-editor-embed.real.spec.ts
//
// The Bunny Stream preview in the lesson editor must send the site origin as
// Referer: the prod video library allows only *.elevityhub.com and blocks
// requests without a referrer, so `no-referrer` made the preview answer 403
// while the same video played in the learner app (prod test 2026-10-28).
// A template check (no browser, no API): Bunny is not reachable from CI.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const template = readFileSync(
  resolve(__dirname, '../src/app/features/courses/lesson-editor/lesson-editor.component.html'),
  'utf-8',
);
const iframe = template.match(/<iframe [^>]*\[src\]="safeEmbed\(\)"[^>]*>/)?.[0] ?? '';

test.describe('Lesson editor video preview iframe', () => {
  test('sends the origin as Referer (Bunny allowed domains), never no-referrer', () => {
    expect(iframe).not.toBe('');
    expect(iframe).toContain('referrerpolicy="strict-origin-when-cross-origin"');
    expect(iframe).not.toContain('no-referrer');
  });
});
