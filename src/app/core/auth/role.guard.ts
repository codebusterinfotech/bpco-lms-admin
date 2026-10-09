// src/app/core/auth/role.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Where an admin enrols in 2FA. */
export const TWO_FACTOR_SETUP_PATH = '/settings/security';

/**
 * "Choose your own password" lives in the learner app at the workspace root
 * (outside this /admin/ build), so it is reached with a full-page navigation (BP-1.3).
 */
export const CHOOSE_PASSWORD_URL = '/choose-password';

export function goToChoosePassword(): void {
  window.location.href = CHOOSE_PASSWORD_URL;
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
