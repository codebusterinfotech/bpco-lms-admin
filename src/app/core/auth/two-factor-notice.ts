// src/app/core/auth/two-factor-notice.ts
//
// LF68: while the workspace requires two-factor for admins and this admin has not set it up,
// every page sends them to Settings > Security (role.guard on load, error.interceptor on a
// refused API call). Say why, once per blocked page, naming the page they tried.
import { ActivatedRouteSnapshot, NavigationEnd, ResolveEnd, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { filter, take } from 'rxjs';

/** One toast per blocked page: a page can make several refused calls at once. */
const QUIET_MS = 1500;
let last: { page: string | null; at: number } = { page: null, at: 0 };

/** The page being opened, kept from the router (a page's first data call can come before the switch ends). */
let target: string | null = null;
let tracking = false;
function trackTarget(router: Router): void {
  if (tracking) return;
  tracking = true;
  router.events.pipe(filter((e) => e instanceof ResolveEnd)).subscribe((e) => (target = pageNameOf((e as ResolveEnd).state.root)));
}

/** "Certificates" from the deepest route title "Certificates · ElevityHub Admin" (null if none). */
export function pageNameOf(root: ActivatedRouteSnapshot | null | undefined): string | null {
  let title: string | undefined;
  // During a guard the resolved `title` is not set yet, so read the route's own title too.
  for (let r = root; r; r = r.firstChild) {
    const own = typeof r.routeConfig?.title === 'string' ? r.routeConfig.title : undefined;
    title = r.title ?? own ?? title;
  }
  const name = title?.split(' · ')[0]?.trim();
  return name || null;
}

/** The page an API call was made for: the one being opened, else the one on screen. */
export function currentPageName(router: Router): string | null {
  trackTarget(router);
  return target ?? pageNameOf(router.routerState.snapshot.root);
}

export function noticeTwoFactorBlock(router: Router, toast: MessageService, pageName: string | null): void {
  trackTarget(router);
  if (pageName === 'Security') return; // already where they need to be
  const now = Date.now();
  if (last.page === pageName && now - last.at < QUIET_MS) return;
  last = { page: pageName, at: now };
  const detail = pageName
    ? `Your workspace requires it for admins before you can open ${pageName}.`
    : 'Your workspace requires it for admins before you can open other pages.';
  // Shown after the Security page has loaded, so the toast area exists (first load included).
  router.events.pipe(filter((e) => e instanceof NavigationEnd), take(1)).subscribe(() =>
    setTimeout(() => toast.add({ severity: 'warn', summary: 'Set up two-factor first', detail, life: 7000 })),
  );
}
