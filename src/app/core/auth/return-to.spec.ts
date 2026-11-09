// LF61: only this app's own pages may be returned to after sign-in.
import { isSafeReturnPath } from './return-to';

describe('isSafeReturnPath (LF61)', () => {
  it('accepts in-app pages, with query and hash', () => {
    for (const ok of ['/courses/abc', '/courses/abc/enrolments/x?tab=progress', '/settings/security#2fa', '/reports']) {
      expect(isSafeReturnPath(ok)).toBe(true);
    }
  });

  it('refuses other sites, odd forms, the root and sign-in pages', () => {
    for (const bad of [
      '//evil.example/x', 'https://evil.example/x', 'javascript:alert(1)', '/\\evil.example', '/https:evil',
      'courses/abc', '', '/', '/login', '/login?error=x', '/forgot-password', '/reset-password/abc', '/choose-password', '/paused',
      null, undefined, 42,
    ]) {
      expect(isSafeReturnPath(bad)).toBe(false);
    }
  });
});
