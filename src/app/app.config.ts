import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { refreshInterceptor } from './core/auth/refresh.interceptor';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import { ConfirmationService, MessageService } from 'primeng/api';
import Aura from '@primeuix/themes/aura';

import { routes } from './app.routes';
import { tokenInterceptor } from './core/auth/token.interceptor';
import { errorInterceptor } from './core/api/error.interceptor';
import { AuthService } from './core/auth/auth.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    // Cookie-based auth → every request sends credentials (token.interceptor).
    provideHttpClient(
      withFetch(),
      // refreshInterceptor after errorInterceptor so an expired token is renewed before the 401 handling (BP-1.4).
      withInterceptors([tokenInterceptor, errorInterceptor, refreshInterceptor]),
    ),
    // Global toast bus (PrimeNG) — error.interceptor + components pop messages.
    MessageService,
    // Global confirm() bus for destructive actions (delete / deactivate / archive).
    ConfirmationService,
    // Restore the session (refresh cookie → /me) before the app renders.
    provideAppInitializer(() => inject(AuthService).bootstrapSession()),
    // PrimeNG 21 styled theming — Aura preset. darkModeSelector pinned to an
    // unused class so the admin UI stays in its light navy/blue palette.
    providePrimeNG({
      theme: {
        preset: Aura,
        options: {
          darkModeSelector: '.app-dark',
          cssLayer: { name: 'primeng', order: 'primeng' },
        },
      },
    }),
  ],
};
