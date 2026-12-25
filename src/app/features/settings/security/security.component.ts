// src/app/features/settings/security/security.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../../core/auth/auth.service';
import type { TwoFactorSetup, TwoFactorStatus } from '../../../core/auth/auth.models';
import { apiError } from '../../../core/api/api-error';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';

/**
 * Personal security settings for the signed-in admin: the TOTP second factor
 * (enrol → confirm → recovery codes) and changing your own password by email,
 * without knowing the current one.
 */
@Component({
  selector: 'app-security-settings',
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './security.component.html',
  styleUrl: './security.component.scss',
})
export class SecurityComponent implements OnInit {
  private fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);
  private toast = inject(MessageService);
  private router = inject(Router);
  private tenant = inject(TenantContextService);

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly status = signal<TwoFactorStatus | null>(null);

  /** Enrolment in progress — QR + seed, cleared once confirmed or cancelled. */
  readonly setup = signal<TwoFactorSetup | null>(null);
  /** Shown exactly once, right after enabling or regenerating. */
  readonly recoveryCodes = signal<string[] | null>(null);
  readonly showDisable = signal(false);
  /** Set once an OTP has been emailed, which reveals the confirm form. */
  readonly otpSentTo = signal<string | null>(null);

  readonly confirmForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\s*\d{6}\s*$/)]],
  });
  readonly passwordForm = this.fb.nonNullable.group({
    password: ['', [Validators.required]],
  });
  /** SEC54: the current password before set-up starts (accounts with a password only). */
  readonly setupForm = this.fb.nonNullable.group({
    password: ['', [Validators.required]],
  });
  readonly otpForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required, Validators.pattern(/^\s*\d{6}\s*$/)]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
  });

  async ngOnInit(): Promise<void> {
    await this.reload();
    this.loading.set(false);
  }

  private async reload(): Promise<void> {
    try {
      this.status.set(await this.auth.twoFactorStatus());
    } catch {
      this.status.set(null);
    }
  }

  // ---- TOTP enrolment -------------------------------------------------------

  async startSetup(): Promise<void> {
    const needsPassword = this.status()?.hasPassword !== false;
    if (needsPassword && this.setupForm.invalid) {
      this.setupForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      this.setup.set(await this.auth.startTwoFactorSetup(needsPassword ? this.setupForm.getRawValue().password : undefined));
      this.setupForm.reset();
      this.recoveryCodes.set(null);
    } catch (err) {
      this.fail(err, 'Could not start two-factor setup.');
    } finally {
      this.busy.set(false);
    }
  }

  cancelSetup(): void {
    this.setup.set(null);
    this.confirmForm.reset();
  }

  async confirmSetup(): Promise<void> {
    if (this.confirmForm.invalid) {
      this.confirmForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      const { recoveryCodes } = await this.auth.enableTwoFactor(
        this.confirmForm.getRawValue().code,
      );
      this.recoveryCodes.set(recoveryCodes);
      this.setup.set(null);
      this.confirmForm.reset();
      await this.reload();
      // Clears "2FA setup required" so the rest of the app opens again (DEC-24).
      await this.auth.refreshUser();
      this.toast.add({
        severity: 'success',
        summary: 'Two-factor authentication on',
        detail: 'You will be asked for a code the next time you sign in.',
        life: 5000,
      });
    } catch (err) {
      this.fail(err, 'That code is not valid. Try the current one from your app.');
    } finally {
      this.busy.set(false);
    }
  }

  async disable(): Promise<void> {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      await this.auth.disableTwoFactor(this.passwordForm.getRawValue().password);
      this.passwordForm.reset();
      this.showDisable.set(false);
      this.recoveryCodes.set(null);
      await this.reload();
      this.toast.add({
        severity: 'warn',
        summary: 'Two-factor authentication off',
        detail: 'Your account is now protected by a password alone.',
        life: 5000,
      });
    } catch (err) {
      this.fail(err, 'Could not turn two-factor authentication off.');
    } finally {
      this.busy.set(false);
    }
  }

  async regenerate(): Promise<void> {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      const { recoveryCodes } = await this.auth.regenerateRecoveryCodes(
        this.passwordForm.getRawValue().password,
      );
      this.recoveryCodes.set(recoveryCodes);
      this.passwordForm.reset();
      await this.reload();
    } catch (err) {
      this.fail(err, 'Could not generate new recovery codes.');
    } finally {
      this.busy.set(false);
    }
  }

  copyRecoveryCodes(): void {
    const codes = this.recoveryCodes();
    if (!codes) return;
    void navigator.clipboard?.writeText(codes.join('\n'));
    this.toast.add({ severity: 'success', summary: 'Copied', detail: 'Recovery codes copied.', life: 2500 });
  }

  dismissRecoveryCodes(): void {
    this.recoveryCodes.set(null);
  }

  // ---- Own password change by email ----------------------------------------

  async sendChange(method: 'link' | 'otp'): Promise<void> {
    this.busy.set(true);
    try {
      const res = await this.auth.requestOwnPasswordChange(method);
      if (method === 'otp') this.otpSentTo.set(res.sentTo);
      this.toast.add({
        severity: 'success',
        summary: method === 'otp' ? 'Code sent' : 'Reset link sent',
        detail: `Sent to ${res.sentTo} — valid for ${res.expiresInMin} minutes.`,
        life: 6000,
      });
    } catch (err) {
      this.fail(err, 'Could not send that. Try again.');
    } finally {
      this.busy.set(false);
    }
  }

  /** Redeeming the OTP kills every session, so we land back on the login screen. */
  async confirmOtp(): Promise<void> {
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      const { otp, newPassword } = this.otpForm.getRawValue();
      await this.auth.confirmOwnPasswordOtp(otp, newPassword);
      this.toast.add({
        severity: 'success',
        summary: 'Password changed',
        // SEC24 (DEC-90): the portal (billing) password is separate; say so at the moment of the change.
        // SW1: a single workspace has no billing account, so that sentence is left out.
        detail: this.tenant.isSingleWorkspace
          ? 'Every session was signed out. Please sign in again.'
          : 'Every session was signed out. Please sign in again. Your billing account (account.elevityhub.com) has its own password: change it there too if someone may know it.',
        life: 10000,
      });
      await this.router.navigate(['/login']);
    } catch (err) {
      this.fail(err, 'Could not change your password.');
    } finally {
      this.busy.set(false);
    }
  }

  private fail(err: unknown, fallback: string): void {
    this.toast.add({
      severity: 'error',
      summary: 'Something went wrong',
      detail: apiError(err).message || fallback,
      life: 5000,
    });
  }
}
