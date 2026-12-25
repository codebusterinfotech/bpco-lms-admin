// src/app/core/auth/auth.service.ts
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  AdminCurrentUser,
  LoginResponse,
  LoginResult,
  MeResponse,
  PasswordChangeRequestResult,
  RefreshResponse,
  TwoFactorSetup,
  TwoFactorStatus,
} from './auth.models';
import {
  isTwoFactorChallenge,
  WorkspaceStatusInfo,
} from './auth.models';
import { RecaptchaService } from './recaptcha.service';
import { apiError } from '../api/api-error';
import { SKIP_ERROR_TOAST } from '../api/skip-error-toast';
import { singleWorkspaceName } from '../tenant/resolve-host';

/** Thrown by login() when the authenticated user is not an admin (§10). */
export interface AuthError {
  code: string;
  message: string;
}

const ADMIN_ROLES = ['tenant_admin', 'super_admin'];
/** Roles allowed into the admin SPA. Managers get a scoped surface (My Team + Reports). */
const APP_ROLES = ['tenant_admin', 'super_admin', 'manager', 'instructor'];

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private recaptcha = inject(RecaptchaService);
  private readonly base = environment.apiBaseUrl; // '/api/v1' (same-origin via proxy)

  private _currentUser = signal<AdminCurrentUser | null>(null);
  private _me = signal<MeResponse | null>(null);

  readonly currentUser = this._currentUser.asReadonly();
  /** Full /me profile (permissions, tenant brand, etc.) once loaded. */
  readonly me = this._me.asReadonly();
  readonly unreadNotificationCount = computed(
    () => this._me()?.unreadNotificationCount ?? 0,
  );

  /**
   * The workspace requires 2FA for admins and this admin hasn't enrolled yet
   * (DEC-24). While true, the guard keeps them on the security page and the
   * API refuses every other admin endpoint.
   */
  private _setupRequired = signal(false);
  readonly twoFactorSetupRequired = this._setupRequired.asReadonly();
  /** Admin set a temporary password: choose your own (learner page) first (BP-1.3). */
  private _passwordChangeRequired = signal(false);
  readonly passwordChangeRequired = this._passwordChangeRequired.asReadonly();
  /** Workspace status and dates (BP-1.7): paused page + trial / grace banners. */
  private _workspace = signal<WorkspaceStatusInfo | null>(null);
  readonly workspace = this._workspace.asReadonly();

  // ---- Login ---------------------------------------------------------------
  /**
   * Authenticate and store the session. Verifies the user is an admin (§10):
   * a learner who logs in here is logged back out and an AuthError is thrown.
   * Returns the redirect target ('/admin').
   */
  /** keepSignedIn: "Keep me signed in" (BP-1.4); false = ends when the browser closes. */
  async login(email: string, password: string, keepSignedIn = true): Promise<LoginResult> {
    let res: LoginResult;
    try {
      res = await this.postLogin(email, password, keepSignedIn);
    } catch (err) {
      // After repeated failures the API demands a captcha and hands back the
      // site key. Solve it transparently and retry once — the user only ever
      // sees the reCAPTCHA badge, never a puzzle.
      const e = apiError(err);
      const siteKey = (e.details as { siteKey?: string } | undefined)?.siteKey;
      if (e.code !== 'AUTH_CAPTCHA_REQUIRED' || !siteKey) throw err;
      const captchaToken = await this.recaptcha.execute(siteKey, 'login');
      res = await this.postLogin(email, password, keepSignedIn, captchaToken);
    }

    // Password accepted but 2FA is on — the caller collects the code and calls
    // verifyTwoFactor(). No session exists yet, so no role check here.
    if (isTwoFactorChallenge(res)) return res;
    return this.completeLogin(res);
  }

  /**
   * Second login step: redeem the challenge with a TOTP or recovery code.
   * `trustDevice` skips the code on this browser for this workspace (30 days).
   */
  async verifyTwoFactor(challengeToken: string, code: string, trustDevice = false): Promise<LoginResponse> {
    const res = await firstValueFrom(
      this.http.post<LoginResponse>(
        `${this.base}/auth/2fa/verify`,
        { challengeToken, code: code.trim(), trustDevice },
        { headers: new HttpHeaders({ 'X-Client-Platform': 'web' }) },
      ),
    );
    return this.completeLogin(res);
  }

  private postLogin(email: string, password: string, keepSignedIn: boolean, captchaToken?: string): Promise<LoginResult> {
    return firstValueFrom(
      this.http.post<LoginResult>(
        `${this.base}/auth/login`,
        captchaToken ? { email, password, keepSignedIn, captchaToken } : { email, password, keepSignedIn },
        { headers: new HttpHeaders({ 'X-Client-Platform': 'web' }) },
      ),
    );
  }

  /** Shared tail of both login paths: enforce admin access, store the session. */
  private async completeLogin(res: LoginResponse): Promise<LoginResponse> {
    const canAccess = res.user.roles.some((r) => APP_ROLES.includes(r));
    if (!canAccess) {
      await this.logout();
      throw {
        code: 'NOT_ADMIN',
        message:
          'This account does not have admin access. Please use the learner ' +
          `login at ${this.learnerLoginUrl(res.user.subdomain)}`,
      } as AuthError;
    }

    this._currentUser.set(res.user);
    this._setupRequired.set(res.twoFactorSetupRequired === true);
    this._passwordChangeRequired.set(res.passwordChangeRequired === true);
    // Status first, so the guard can send a paused workspace's admin to /paused (BP-1.7).
    await this.loadWorkspaceStatus();
    // Load the fuller profile (permissions, tenant brand) — best-effort.
    void this.refreshUser();
    return res;
  }

  // ---- Two-factor (TOTP) management ----------------------------------------
  twoFactorStatus(): Promise<TwoFactorStatus> {
    return firstValueFrom(this.http.get<TwoFactorStatus>(`${this.base}/auth/2fa/status`));
  }

  /** Start enrolment — returns the QR code and the seed for manual entry. */
  startTwoFactorSetup(password?: string): Promise<TwoFactorSetup> {
    // SEC54 (DEC-71): the current password; none for a Google-only account (recent sign-in instead).
    return firstValueFrom(this.http.post<TwoFactorSetup>(`${this.base}/auth/2fa/setup`, password ? { password } : {}));
  }

  /** Confirm enrolment with a live code; the recovery codes are shown once. */
  enableTwoFactor(code: string): Promise<{ recoveryCodes: string[] }> {
    return firstValueFrom(
      this.http.post<{ recoveryCodes: string[] }>(`${this.base}/auth/2fa/enable`, { code }),
    );
  }

  async disableTwoFactor(password: string): Promise<void> {
    await firstValueFrom(this.http.post(`${this.base}/auth/2fa/disable`, { password }));
  }

  regenerateRecoveryCodes(password: string): Promise<{ recoveryCodes: string[] }> {
    return firstValueFrom(
      this.http.post<{ recoveryCodes: string[] }>(`${this.base}/auth/2fa/recovery-codes`, {
        password,
      }),
    );
  }

  // ---- Own password change by email (no current password needed) -----------
  /** POST /me/password-change/request — emails a reset link or a 6-digit code. */
  requestOwnPasswordChange(method: 'link' | 'otp'): Promise<PasswordChangeRequestResult> {
    return firstValueFrom(
      this.http.post<PasswordChangeRequestResult>(`${this.base}/me/password-change/request`, {
        method,
      }),
    );
  }

  /** POST /me/password-change/confirm-otp — revokes every session, including this one. */
  async confirmOwnPasswordOtp(otp: string, newPassword: string): Promise<void> {
    await firstValueFrom(
      this.http.post(`${this.base}/me/password-change/confirm-otp`, { otp, newPassword }),
    );
    this.clearSession();
  }

  // ---- Logout --------------------------------------------------------------
  /**
   * A fresh one-time link to the customer portal (BP-3.7): signs the person in
   * there when they own the workspace's portal account; valid 30 s, once.
   */
  async billingLink(): Promise<{ url: string; signedIn: boolean }> {
    return firstValueFrom(this.http.post<{ url: string; signedIn: boolean }>(`${this.base}/workspace-status/billing-link`, {}));
  }

  /** Where learners sign in. SW1: on this site address (its own dev server locally), not <name>.elevityhub.com. */
  private learnerLoginUrl(subdomain: string): string {
    if (!singleWorkspaceName(environment.singleWorkspace)) return `https://${subdomain}.elevityhub.com/login`;
    const { protocol, hostname, port, origin } = window.location;
    return port === '4200' ? `${protocol}//${hostname}:4201/login` : `${origin}/login`;
  }

  /** How many workspaces this person can open (BP-2.3): "Switch workspace" shows from 2. */
  async workspaceCount(): Promise<number> {
    // SW1: one workspace, nothing to switch to (and no request).
    if (singleWorkspaceName(environment.singleWorkspace)) return 1;
    const res = await firstValueFrom(
      this.http.get<{ workspaces: unknown[] }>(`${this.base}/auth/my-workspaces`),
    );
    return res.workspaces.length;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.base}/auth/logout`, {}));
    } catch {
      // idempotent — ignore network / already-logged-out errors
    }
    this.clearSession();
  }

  /** Clear local auth state without a network call (used by the 401 interceptor). */
  clearSession(): void {
    this.zoneShared = false;
    this._currentUser.set(null);
    this._me.set(null);
    this._workspace.set(null);
  }

  // ---- Workspace time zone (OP174) -----------------------------------------
  private zoneShared = false;

  /**
   * OP174 (batch 7 answer a): once per app session a workspace admin's browser time zone goes to
   * the server, which saves it only while the workspace zone is still unset (the first admin's
   * sign-in fills it). Not sent while two-factor setup or a password change comes first (the API
   * refuses other calls then). Best effort and silent: India time is used until it is saved.
   */
  private shareBrowserTimeZone(): void {
    const roles = this._currentUser()?.roles ?? [];
    if (this.zoneShared || !roles.includes('tenant_admin') || this._setupRequired() || this._passwordChangeRequired()) return;
    const zone = browserTimeZone();
    if (!zone) return;
    this.zoneShared = true;
    this.http
      .post(`${this.base}/admin/tenant-settings/browser-time-zone`, { time_zone: zone }, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
      .subscribe({ error: () => undefined });
  }

  // ---- Session restore -----------------------------------------------------
  /**
   * App-boot session restore. Uses the refresh cookie to mint a fresh session
   * (POST /auth/refresh is excluded from the 401 redirect), then loads /me.
   * No valid session → leaves state null; route guards send the user to login.
   */
  async bootstrapSession(): Promise<void> {
    const ok = await this.refresh();
    if (ok) await Promise.all([this.refreshUser(), this.loadWorkspaceStatus()]);
  }

  /** GET /workspace-status (BP-1.7). Best-effort: null when it can't be read. */
  async loadWorkspaceStatus(): Promise<WorkspaceStatusInfo | null> {
    try {
      this._workspace.set(await firstValueFrom(this.http.get<WorkspaceStatusInfo>(`${this.base}/workspace-status`)));
    } catch {
      this._workspace.set(null);
    }
    return this._workspace();
  }

  /** GET /me → populate full profile + compact user. Returns null on 401. */
  async refreshUser(): Promise<AdminCurrentUser | null> {
    try {
      const me = await firstValueFrom(
        this.http.get<MeResponse>(`${this.base}/me`),
      );
      this._me.set(me);
      this._setupRequired.set(me.twoFactorSetupRequired === true);
      this._passwordChangeRequired.set(me.passwordChangeRequired === true);
      const user = this.fromMe(me);
      this._currentUser.set(user);
      this.shareBrowserTimeZone();
      return user;
    } catch {
      return null;
    }
  }

  /** POST /auth/refresh — rotate tokens. Returns true if a session was restored. */
  private renewal: Promise<boolean> | null = null;

  /**
   * Renew the session once for everyone waiting (BP-1.4): requests that fail
   * together with an expired token share this one POST /auth/refresh.
   */
  renewOnce(): Promise<boolean> {
    this.renewal ??= this.refresh().finally(() => (this.renewal = null));
    return this.renewal;
  }

  async refresh(): Promise<boolean> {
    try {
      const res = await firstValueFrom(
        this.http.post<RefreshResponse>(`${this.base}/auth/refresh`, {}),
      );
      this._currentUser.set(res.user);
      return true;
    } catch {
      return false;
    }
  }

  // ---- Password reset ------------------------------------------------------
  /** POST /auth/forgot-password — always resolves (anti-enumeration). */
  async requestPasswordReset(email: string): Promise<void> {
    await firstValueFrom(
      this.http.post(`${this.base}/auth/forgot-password`, { email }),
    );
  }

  /** POST /auth/reset-password — throws ApiError on weak password / bad token. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    await firstValueFrom(
      this.http.post(`${this.base}/auth/reset-password`, {
        token,
        newPassword,
      }),
    );
  }

  // ---- State helpers -------------------------------------------------------
  get isAuthenticated(): boolean {
    return this._currentUser() !== null;
  }

  get isAdminRole(): boolean {
    const roles = this._currentUser()?.roles ?? [];
    return roles.some((r) => ADMIN_ROLES.includes(r));
  }

  /** Manager (but not admin) — gets the scoped My Team surface. */
  get isManagerRole(): boolean {
    return (this._currentUser()?.roles ?? []).includes('manager');
  }

  /** A manager who is not also a workspace admin: only team-scoped data is open to them. */
  get isManagerOnly(): boolean {
    const roles = this._currentUser()?.roles ?? [];
    return roles.includes('manager') && !roles.includes('tenant_admin');
  }

  /** Instructor (LF3): authors their own and shared courses; the API limits them to those. */
  get isInstructorRole(): boolean {
    return (this._currentUser()?.roles ?? []).includes('instructor');
  }

  /** Admin or instructor: may open the course list and the course builder (LF3). */
  get canAuthorCourses(): boolean {
    return this.isAdminRole || this.isInstructorRole;
  }

  /** Admin or manager: may read the department list (report filters). An instructor alone may not (LF3). */
  get canListDepartments(): boolean {
    return this.isAdminRole || this.isManagerRole;
  }

  /** Any role allowed into the admin SPA (admin, manager, instructor). */
  get canAccessApp(): boolean {
    const roles = this._currentUser()?.roles ?? [];
    return roles.some((r) => APP_ROLES.includes(r));
  }

  private fromMe(me: MeResponse): AdminCurrentUser {
    return {
      id: me.id,
      email: me.email,
      name: me.name,
      avatarUrl: me.avatarUrl,
      roles: me.roles,
      tenantId: me.tenantId,
      subdomain: me.tenant.subdomain,
    };
  }
}

/** The browser's IANA time zone, or '' when it cannot be read (OP174). */
function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    return '';
  }
}
