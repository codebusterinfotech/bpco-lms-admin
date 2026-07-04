// src/app/core/auth/role.guard.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Any app role (admin, manager, instructor) may enter the SPA shell. */
export const adminRoleGuard: CanActivateFn = () => {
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
