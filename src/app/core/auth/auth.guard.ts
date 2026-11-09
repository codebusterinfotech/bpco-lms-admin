// src/app/core/auth/auth.guard.ts
import { rememberReturnTo } from './return-to';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Bare authentication check — bounces unauthenticated users to /login. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated) {
    rememberReturnTo(state.url); // LF61
    router.navigate(['/login']);
    return false;
  }
  return true;
};

