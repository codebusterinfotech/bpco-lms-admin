// src/app/features/auth/reset-password/reset-password.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';
import { apiError } from '../../../core/api/api-error';

/**
 * Admin reset-password screen (admin-reset-password-desktop.html). Reads the
 * reset token from ?token=, shows live password requirements (≥8 chars, ≥1
 * letter, ≥1 number) + confirm match, and on success redirects to /login
 * (backend revokes all sessions; no auto-login — api-spec §9).
 * Phase 0: AuthService.resetPassword is stubbed (wired in Module 1).
 */
@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, TitleCasePipe],
  templateUrl: './reset-password.component.html',
  styleUrl: './reset-password.component.scss',
})
export class ResetPasswordComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private tenant = inject(TenantContextService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  readonly subdomain = this.tenant.subdomain ?? 'workspace';
  readonly avatarLetter = this.subdomain.charAt(0).toUpperCase();
  private readonly token =
    this.route.snapshot.queryParamMap.get('token') ?? '';

  readonly showNew = signal(false);
  readonly showConfirm = signal(false);
  readonly submitting = signal(false);
  readonly done = signal(false);
  /** Auto-redirect delay. Bound to the progress bar so the two can't drift. */
  readonly redirectMs = 2000;
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required]],
    confirmPassword: ['', [Validators.required]],
  });

  private readonly newPassword = toSignal(
    this.form.controls.newPassword.valueChanges,
    { initialValue: '' },
  );
  private readonly confirmPassword = toSignal(
    this.form.controls.confirmPassword.valueChanges,
    { initialValue: '' },
  );

  // Live password requirements (api-spec §9).
  readonly hasMinLength = computed(() => this.newPassword().length >= 8);
  readonly hasLetter = computed(() => /[A-Za-z]/.test(this.newPassword()));
  readonly hasNumber = computed(() => /\d/.test(this.newPassword()));
  readonly allRequirementsMet = computed(
    () => this.hasMinLength() && this.hasLetter() && this.hasNumber(),
  );
  readonly passwordsMatch = computed(
    () =>
      this.confirmPassword().length > 0 &&
      this.newPassword() === this.confirmPassword(),
  );
  readonly confirmMismatch = computed(
    () => this.confirmPassword().length > 0 && !this.passwordsMatch(),
  );
  readonly canSubmit = computed(
    () =>
      this.allRequirementsMet() &&
      this.passwordsMatch() &&
      !this.submitting(),
  );

  toggleNew(): void {
    this.showNew.update((v) => !v);
  }

  toggleConfirm(): void {
    this.showConfirm.update((v) => !v);
  }

  async submit(): Promise<void> {
    if (!this.canSubmit()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.auth.resetPassword(this.token, this.newPassword());
      this.done.set(true);
      // No auto-login by design — send the user to log in fresh.
      setTimeout(() => this.router.navigate(['/login']), this.redirectMs);
    } catch (err) {
      const e = apiError(err);
      if (e.code === 'AUTH_RESET_TOKEN_INVALID') {
        this.errorMessage.set(
          'This reset link is invalid or expired. Request a new one.',
        );
      } else if (e.code === 'AUTH_PASSWORD_TOO_WEAK') {
        this.errorMessage.set('Password does not meet the requirements.');
      } else {
        this.errorMessage.set(e.message || 'Could not reset your password.');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
