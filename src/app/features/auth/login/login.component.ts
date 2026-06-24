// src/app/features/auth/login/login.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';
import { apiError } from '../../../core/api/api-error';

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'Invalid email or password.',
  AUTH_ACCOUNT_LOCKED:
    'Your account is locked. Contact your administrator.',
  AUTH_ACCOUNT_DEACTIVATED: 'Your account has been deactivated.',
  AUTH_GOOGLE_REQUIRED: 'This account requires Google Sign-In.',
  RATE_LIMITED: 'Too many login attempts. Try again later.',
  TENANT_SUSPENDED: 'This workspace has been suspended. Contact support.',
};

/**
 * Admin login screen (admin-login-desktop.html): centered tenant header,
 * email + password (with show/hide), forgot-password link, and a learner
 * sign-in link. Calls POST /auth/login and verifies the admin role (§10).
 */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, TitleCasePipe],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private tenant = inject(TenantContextService);
  private router = inject(Router);

  readonly subdomain = this.tenant.subdomain ?? 'workspace';
  readonly avatarLetter = this.subdomain.charAt(0).toUpperCase();

  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  readonly emailInvalid = computed(() => {
    const c = this.form.controls.email;
    return c.invalid && (c.touched || c.dirty);
  });

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  async submit(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    try {
      const { email, password } = this.form.getRawValue();
      const res = await this.auth.login(email, password);
      await this.router.navigateByUrl(res.redirectTo || '/');
    } catch (err) {
      this.errorMessage.set(this.messageFor(err));
    } finally {
      this.loading.set(false);
    }
  }

  private messageFor(err: unknown): string {
    const e = apiError(err);
    if (e.code && LOGIN_ERROR_MESSAGES[e.code]) return LOGIN_ERROR_MESSAGES[e.code];
    // NOT_ADMIN (and anything else) → use the server/app-provided message.
    return e.message || 'Could not sign in. Please try again.';
  }
}
