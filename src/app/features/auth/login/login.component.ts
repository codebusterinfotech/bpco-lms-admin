// src/app/features/auth/login/login.component.ts
import { takeReturnTo } from '../../../core/auth/return-to';
import { goToChoosePassword } from '../../../core/auth/role.guard';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { googleSignIn } from '../../../core/auth/google-sign-in';
import { isTwoFactorChallenge, type LoginResponse } from '../../../core/auth/auth.models';
import { TenantContextService } from '../../../core/tenant/tenant-context.service';
import { apiError } from '../../../core/api/api-error';
import { brandText } from '../../../core/brand/brand';

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  // SEC60 (DEC-73): the same for an unknown email, a wrong password and a Google-only account.
  AUTH_INVALID_CREDENTIALS: 'Invalid email or password. If you usually sign in with Google, use Continue with Google.',
  AUTH_ACCOUNT_LOCKED:
    'Your account is locked. Contact your administrator.',
  AUTH_ACCOUNT_DEACTIVATED: 'Your account has been deactivated.',
  AUTH_INVITE_PENDING: 'Please accept your invite first, using the link in your invite email.',
  AUTH_GOOGLE_REQUIRED: 'This account requires Google Sign-In.',
  RATE_LIMITED: 'Too many login attempts. Try again later.',
  // Workspace status (BP-1.7)
  TENANT_SUSPENDED: 'This workspace is suspended. Contact ElevityHub support.',
  TENANT_PAUSED: 'This workspace is paused. Please contact your company admin.',
  AUTH_CAPTCHA_FAILED: 'The security check failed. Please try again.',
  AUTH_2FA_CODE_INVALID:
    'That code is not valid. Check your authenticator app and try again.',
  AUTH_2FA_CHALLENGE_INVALID:
    'This sign-in attempt expired. Please enter your password again.',
  AUTH_ACCOUNT_DISABLED: 'This account has been disabled. Contact support.',
};

/** SW22: the texts of a build without Google sign-in. They do not speak of Google. */
const INVALID_CREDENTIALS_NO_GOOGLE = 'Invalid email or password.';
const SIGN_IN_FAILED_NO_GOOGLE = 'Sign-in failed. Please sign in with your email and password.';

/**
 * Admin login screen (admin-login-desktop.html): centered tenant header,
 * email + password (with show/hide), forgot-password link, and a learner
 * sign-in link. Calls POST /auth/login and verifies the admin role (§10).
 */
/** Google sign-in problems sent back as ?error=<code> (BP-2.4, DEC-26). */
const GOOGLE_ERRORS: Record<string, string> = {
  AUTH_GOOGLE_EMAIL_NOT_FOUND: 'No ElevityHub account for this Google email. Ask your company admin to add you.',
  AUTH_GOOGLE_EMAIL_MISMATCH: "This Google account doesn't match your ElevityHub login. Sign in with your original method.",
  AUTH_GOOGLE_EMAIL_UNVERIFIED: "Google hasn't verified this email address yet. Verify it with Google, or sign in with your password.",
  AUTH_GOOGLE_STATE_INVALID: 'Sign-in failed (security check). Please try again.',
  AUTH_PASSWORD_REQUIRED: 'This workspace asks for your email and password. Please sign in with them.',
  AUTH_ACCOUNT_LOCKED: 'Your account is locked. Contact your administrator.',
  TENANT_PAUSED: 'This workspace is paused.',
  TENANT_SUSPENDED: 'This workspace is suspended. Contact ElevityHub support.',
};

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

  /** SW22: false in this client copy. Then there is no "Continue with Google" button and no word about Google. */
  readonly googleSignIn = googleSignIn();

  readonly subdomain = this.tenant.subdomain ?? 'workspace';
  readonly avatarLetter = this.subdomain.charAt(0).toUpperCase();

  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);

  /**
   * 'password' → 'code' once the API answers with a 2FA challenge. The token is
   * held only in memory and dies with the component.
   */
  readonly step = signal<'password' | 'code'>('password');
  private challengeToken: string | null = null;

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    /** "Keep me signed in" (BP-1.4); unticked = ends when the browser closes. */
    keepSignedIn: [true],
  });

  /** Second step: a 6-digit authenticator code, or a recovery code. */
  readonly codeForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.minLength(6)]],
    trustDevice: false,
  });

  /** "Continue with Google" (BP-2.4): starts on app., comes back to this workspace's /admin. */
  get googleInitiateUrl(): string {
    const { protocol, hostname, port } = window.location;
    // SW1: one site address, so Google starts and returns right here (there is no app. address).
    const central = this.tenant.isSingleWorkspace
      ? window.location.origin
      : `${protocol}//${hostname.replace(/^[^.]+\./, 'app.')}${port ? `:${port}` : ''}`;
    const keep = this.form.controls.keepSignedIn.value ? '' : '&keep=0';
    return `${central}/api/v1/auth/google/initiate?from=${encodeURIComponent(this.subdomain)}&to=admin${keep}`;
  }

  constructor() {
    // Back from Google with a problem: /admin/login?error=<code> (BP-2.4).
    const code = new URLSearchParams(window.location.search).get('error');
    if (code) {
      this.errorMessage.set(
        this.googleSignIn
          ? brandText(GOOGLE_ERRORS[code] ?? 'Google sign-in failed. Please try again.')
          : SIGN_IN_FAILED_NO_GOOGLE,
      );
      history.replaceState(history.state, '', window.location.pathname);
    }
  }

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
      const res = await this.auth.login(email, password, this.form.controls.keepSignedIn.value);
      if (isTwoFactorChallenge(res)) {
        this.challengeToken = res.challengeToken;
        this.step.set('code');
        return;
      }
      await this.afterLogin(res);
    } catch (err) {
      this.errorMessage.set(this.messageFor(err));
    } finally {
      this.loading.set(false);
    }
  }

  /** Second step — redeem the challenge with the authenticator/recovery code. */
  async submitCode(): Promise<void> {
    this.errorMessage.set(null);
    if (this.codeForm.invalid || !this.challengeToken) {
      this.codeForm.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    try {
      const { code, trustDevice } = this.codeForm.getRawValue();
      const res = await this.auth.verifyTwoFactor(this.challengeToken, code, trustDevice);
      await this.afterLogin(res);
    } catch (err) {
      this.errorMessage.set(this.messageFor(err));
      // An expired or burnt challenge can't be retried — start over.
      if (apiError(err).code === 'AUTH_2FA_CHALLENGE_INVALID') this.backToPassword();
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * The app is served under /admin/, so the API's redirectTo '/admin' means
   * this app's root. An admin with a temporary password chooses their own
   * first (BP-1.3); one who must set up required 2FA goes to security.
   */
  private async afterLogin(res: LoginResponse): Promise<void> {
    if (res.passwordChangeRequired) {
      goToChoosePassword();
      return;
    }
    // LF61: the page a link pointed to (used once); two-factor setup still comes first.
    const back = takeReturnTo();
    await this.router.navigateByUrl(res.twoFactorSetupRequired ? '/settings/security' : (back ?? '/'));
  }

  backToPassword(): void {
    this.challengeToken = null;
    this.codeForm.reset();
    this.step.set('password');
  }

  private messageFor(err: unknown): string {
    const e = apiError(err);
    if (e.code === 'AUTH_INVALID_CREDENTIALS' && !this.googleSignIn) return INVALID_CREDENTIALS_NO_GOOGLE;
    if (e.code && LOGIN_ERROR_MESSAGES[e.code]) return brandText(LOGIN_ERROR_MESSAGES[e.code]);
    // NOT_ADMIN (and anything else) → use the server/app-provided message.
    return e.message || 'Could not sign in. Please try again.';
  }
}
