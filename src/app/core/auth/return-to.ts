// src/app/core/auth/return-to.ts
//
// LF61: a signed-out admin who opens a link to a page lands on that page after signing in.
// The wanted page is kept in this browser tab (sessionStorage), so it also survives the
// "Continue with Google" round trip. Only this app's own pages are accepted, it is used
// once, and it expires after 30 minutes.

const KEY = 'eh.admin.returnTo';
const MAX_AGE_MS = 30 * 60_000;
/** Pages that are part of signing in: never a place to return to. */
const SIGN_IN_PAGES = /^\/(login|forgot-password|reset-password|choose-password|accept-invite|paused|auth)(\/|\?|#|$)/;

/** An in-app path such as "/courses/abc?tab=x": starts with one "/", no scheme, no host. */
export function isSafeReturnPath(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    url.startsWith('/') &&
    !url.startsWith('//') &&
    !url.includes('\\') &&
    !/^\/+[a-z][a-z0-9+.-]*:/i.test(url) &&
    url !== '/' &&
    !SIGN_IN_PAGES.test(url)
  );
}

/** Remember the page a signed-out admin tried to open (router URL, e.g. state.url). */
export function rememberReturnTo(url: string): void {
  if (!isSafeReturnPath(url)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ url, at: Date.now() }));
  } catch {
    /* storage blocked: they land on the dashboard as before */
  }
}

/** The remembered page, once: it is removed whether or not it is still good. */
export function takeReturnTo(): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const { url, at } = JSON.parse(raw) as { url?: unknown; at?: unknown };
    if (typeof at !== 'number' || Date.now() - at > MAX_AGE_MS) return null;
    return isSafeReturnPath(url) ? url : null;
  } catch {
    return null;
  }
}
