// src/app/features/auth/login/login.component.ts
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';

/**
 * Admin login screen (admin-login-desktop.html): centered tenant header,
 * email + password (with show/hide), forgot-password link, and a learner
 * sign-in link. Phase 0 renders with design tokens; AuthService.login is
 * stubbed and wired to POST /auth/login in Module 1.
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
      await this.auth.login(email, password);
    } catch {
      // Phase 0: login is a stub. Module 1 replaces this with the real flow.
      this.errorMessage.set('Sign-in is not available yet — wired in Module 1.');
    } finally {
      this.loading.set(false);
    }
  }
}
