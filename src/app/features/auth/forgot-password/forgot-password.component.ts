// src/app/features/auth/forgot-password/forgot-password.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';

/**
 * Admin forgot-password screen (admin-forgot-password-desktop.html). Two states:
 * the request form and the "check your email" confirmation. The backend always
 * returns 200 to avoid email enumeration, so submit always advances to success.
 * Phase 0: AuthService.requestPasswordReset is stubbed (wired in Module 1).
 */
@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, TitleCasePipe],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private tenant = inject(TenantContextService);

  readonly subdomain = this.tenant.subdomain ?? 'workspace';
  readonly avatarLetter = this.subdomain.charAt(0).toUpperCase();

  readonly sent = signal(false);
  readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  readonly emailInvalid = computed(() => {
    const c = this.form.controls.email;
    return c.invalid && (c.touched || c.dirty);
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    try {
      await this.auth.requestPasswordReset(this.form.getRawValue().email);
    } finally {
      // Always show success (anti-enumeration): the result is intentionally
      // the same whether or not the email exists.
      this.submitting.set(false);
      this.sent.set(true);
    }
  }

  tryAgain(): void {
    this.sent.set(false);
  }
}
