// src/app/core/auth/role.guard.ts
import { rememberReturnTo, takeReturnTo } from './return-to';
import { MessageService } from 'primeng/api';
import { noticeTwoFactorBlock, pageNameOf } from './two-factor-notice';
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
    rememberReturnTo(state.url); // LF61: back here after signing in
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
    noticeTwoFactorBlock(router, inject(MessageService), pageNameOf(state.root)); // LF68: say why
    return router.parseUrl(TWO_FACTOR_SETUP_PATH);
  }
  // LF61: back from "Continue with Google" the app opens at its root; open the linked page instead.
  if (state.url === '/') {
    const back = takeReturnTo();
    if (back) return router.parseUrl(back);
  }
  return true;
};

/** Where a signed-in user who may not open a page goes instead: managers to My Team, instructors to Courses (LF3). */
function landingFor(auth: AuthService): string[] {
  if (auth.isManagerRole) return ['/my-team'];
  if (auth.isInstructorRole) return ['/courses'];
  return ['/forbidden'];
}

/**
 * Admin-only surfaces (Dashboard, Users, Departments, Cohorts, Settings, Categories).
 * Manager accounts are redirected to My Team, instructors to Courses.
 */
export const adminOnlyGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    rememberReturnTo(state.url); // LF61: back here after signing in
    router.navigate(['/login']);
    return false;
  }
  if (!auth.isAdminRole) {
    router.navigate(landingFor(auth));
    return false;
  }
  return true;
};

/**
 * My Team, Team Roster and Enrol team (OP221): people with the manager role, admins included
 * when they also have it. Without it, admins go to the Dashboard and instructors to Courses
 * (the API answers 403 for these screens).
 */
export const managerGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    rememberReturnTo(state.url); // LF61: back here after signing in
    router.navigate(['/login']);
    return false;
  }
  if (!auth.isManagerRole) {
    router.navigate(auth.isAdminRole ? ['/'] : landingFor(auth));
    return false;
  }
  return true;
};

/**
 * Audit log (OP71, DEC-186): admins (both tabs), instructors ("Changes" of their own courses),
 * managers ("Sign-in activity" of their team). The API limits each role's rows.
 */
export const auditGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    rememberReturnTo(state.url); // LF61: back here after signing in
    router.navigate(['/login']);
    return false;
  }
  if (!auth.isAdminRole && !auth.isInstructorRole && !auth.isManagerRole) {
    router.navigate(['/forbidden']);
    return false;
  }
  return true;
};

/**
 * Course list, course builder and enrolment detail (LF3): admins and instructors.
 * The API limits an instructor to the courses they own or share.
 */
export const courseAuthorGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    rememberReturnTo(state.url); // LF61: back here after signing in
    router.navigate(['/login']);
    return false;
  }
  if (!auth.canAuthorCourses) {
    router.navigate(landingFor(auth));
    return false;
  }
  return true;
};
