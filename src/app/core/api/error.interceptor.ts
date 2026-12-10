// src/app/core/api/error.interceptor.ts
import { rememberReturnTo } from '../auth/return-to';
import { goToChoosePassword } from '../auth/role.guard';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { apiError } from './api-error';
import { currentPageName, noticeTwoFactorBlock } from '../auth/two-factor-notice';

// Kept in its own file so the auth service can use it without an import loop (OP174).
import { SKIP_ERROR_TOAST } from './skip-error-toast';
export { SKIP_ERROR_TOAST };

/** Short, human title per HTTP status for the toast summary. */
function titleFor(status: number): string {
  switch (status) {
    case 400:
      return 'Please check the details'; // OP213: plain words (user 2026-12-10)
    case 403:
      return 'Not allowed';
    case 404:
      return 'Not found';
    case 409:
      return "Can't do this"; // OP213: plain words (user 2026-12-10)
    case 429:
      return 'Too many requests';
    case 0:
      return 'Network error';
    default:
      return 'Something went wrong';
  }
}

/**
 * Centralised error handling:
 *  - 401 on a non-auth endpoint → clear session, bounce to /login (+ a toast).
 *  - any other error on a non-auth endpoint → toast the backend's message.
 * Auth endpoints (login/refresh/logout/forgot/reset) are skipped — those screens
 * render their own inline errors.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const auth = inject(AuthService);
  const toast = inject(MessageService);
  const isAuthEndpoint = req.url.includes('/auth/');

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isAuthEndpoint) {
        auth.clearSession();
        rememberReturnTo(router.url); // LF61: back to this page after signing in again
        void router.navigate(['/login']);
        toast.add({
          severity: 'warn',
          summary: 'Session expired',
          detail: 'Please sign in again.',
          life: 4000,
        });
      } else if (err.status === 403 && apiError(err).code === 'TENANT_PAUSED_ADMIN') {
        // Workspace paused (BP-1.7): the admin's only page.
        void auth.loadWorkspaceStatus().then(() => router.navigate(['/paused'], { replaceUrl: true }));
      } else if (
        err.status === 403 &&
        !isAuthEndpoint &&
        (apiError(err).code === 'TENANT_PAUSED' || apiError(err).code === 'TENANT_SUSPENDED')
      ) {
        // Paused (staff other than the admin) or suspended (everyone), mid-session (BP-1.7).
        auth.clearSession();
        void router.navigate(['/login'], { replaceUrl: true });
        toast.add({ severity: 'warn', summary: 'Workspace unavailable', detail: apiError(err).message, life: 8000 });
      } else if (err.status === 403 && apiError(err).code === 'AUTH_PASSWORD_CHANGE_REQUIRED') {
        // Admin set a temporary password: choose your own first (BP-1.3).
        goToChoosePassword();
      } else if (err.status === 403 && apiError(err).code === 'AUTH_2FA_SETUP_REQUIRED') {
        // Workspace requires 2FA for admins and this admin hasn't enrolled (DEC-24).
        noticeTwoFactorBlock(router, toast, currentPageName(router)); // LF68: say why
        void router.navigate(['/settings/security']);
      } else if (!isAuthEndpoint && !req.context.get(SKIP_ERROR_TOAST)) {
        const body = apiError(err);
        toast.add({
          severity: 'error',
          summary: titleFor(err.status),
          detail: body.message ?? 'Something went wrong. Please try again.',
          life: 5000,
        });
      }
      return throwError(() => err);
    }),
  );
};
