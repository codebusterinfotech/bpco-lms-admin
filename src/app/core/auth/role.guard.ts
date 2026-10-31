// src/app/core/auth/role.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Where an admin enrols in 2FA. */
export const TWO_FACTOR_SETUP_PATH = '/settings/security';

/** The only page a paused workspace's admin can open (BP-1.7). */
export const PAUSED_PATH = '/paused';

/** `/paused` itself: signed in and the workspace really is paused, else home / login. */
export const pausedPageGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated) return router.parseUrl('/login');
  return auth.workspace()?.status === 'paused' ? true : router.parseUrl('/');
};

/**
 * "Choose your own password" lives in the learner app at the workspace root
 * (outside this /admin/ build), so it is reached with a full-page navigation (BP-1.3).
 */
export const CHOOSE_PASSWORD_URL = '/choose-password';

export function goToChoosePassword(): void {
  window.location.href = CHOOSE_PASSWORD_URL;
}

/**
 * Sign-in page, opened fresh (a typed address or a bookmark) by someone with a live
 * session and access to this app: go to the app instead of showing the form. In-app
 * navigations pass, and `?error` keeps its Google sign-in message.
 */
export const guestGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated || !auth.canAccessApp) return true;
  if (router.currentNavigation()?.previousNavigation) return true;
  if (route.queryParamMap.has('error')) return true;
  return router.parseUrl('/');
};

/** The learner build lives at the host root; locally it is its own dev server. */
export function learnerAppUrl(): string {
  const { protocol, hostname, port } = window.location;
  return port === '4200' ? `${protocol}//${hostname}:4201/` : '/';
}

/**
 * Any app role (admin, manager, instructor) may enter the SPA shell. While the
 * workspace requires 2FA for admins and this admin hasn't enrolled (DEC-24),
 * only the security page is reachable. An admin with a temporary password
 * chooses their own first (BP-1.3).
 */
export const adminRoleGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    router.navigate(['/login']);
    return false;
  }
  if (!auth.canAccessApp) {
    router.navigate(['/forbidden']);
    return false;
  }
  if (auth.passwordChangeRequired()) {
    goToChoosePassword();
    return false;
  }
  // Paused workspace (BP-1.7): the admin can open only the "Workspace paused" page.
  if (auth.workspace()?.status === 'paused') {
    return router.parseUrl(PAUSED_PATH);
  }
  if (auth.twoFactorSetupRequired() && !state.url.startsWith(TWO_FACTOR_SETUP_PATH)) {
    return router.parseUrl(TWO_FACTOR_SETUP_PATH);
  }
  return true;
};

/**
 * Admin-only surfaces (Users, Departments, Cohorts, Settings, Course builder).
 * Manager-only accounts are redirected to their My Team landing.
 */
export const adminOnlyGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    router.navigate(['/login']);
    return false;
  }
  if (!auth.isAdminRole) {
    router.navigate(auth.isManagerRole ? ['/my-team'] : ['/forbidden']);
    return false;
  }
  return true;
};
