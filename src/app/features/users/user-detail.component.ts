// src/app/features/users/user-detail.component.ts
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UsersApiService } from '../../core/api/users.api.service';
import { UserDetailDto, AssignableRole } from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { UserTabsComponent } from './user-tabs.component';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { passwordOk } from './user-invite.component';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

const ROLE_LABEL: Record<AssignableRole, string> = { tenant_admin: 'Workspace Admin', manager: 'Manager', instructor: 'Instructor', learner: 'Learner' };

/** User detail page: header + M5 §3 tabs (enrolments / quiz history / activity, via UserTabsComponent). Mockups 04–06 + off-scope 404 (mockup 17). */
@Component({
  selector: 'app-user-detail',
  imports: [KeyActivateDirective, TitleCasePipe, RouterLink, UserTabsComponent, ConfirmDialog],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
})
export class UserDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(UsersApiService);
  private auth = inject(AuthService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);

  /** 2FA state of the person's login (admins only, from GET /users/:id). */
  readonly twoFactor = signal<{ enabled: boolean; adminCanDisable: boolean } | null>(null);
  readonly twoFactorBusy = signal(false);

  /** Admin may set this person's password (one workspace only, BP-1.3); null = not loaded / not admin. */
  readonly canSetPassword = signal<boolean | null>(null);
  readonly pwModalOpen = signal(false);
  readonly pwValue = signal('');
  readonly pwShow = signal(false);
  readonly pwMustChange = signal(true);
  readonly pwSaving = signal(false);
  readonly pwError = signal<string | null>(null);
  readonly pwValid = computed(() => passwordOk(this.pwValue()));
  readonly resetBusy = signal(false);

  readonly ROLE_LABEL = ROLE_LABEL;
  userId = '';
  readonly user = signal<UserDetailDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Off-scope / non-existent user → the mockup-17 "Member not found" card. */
  readonly notFound = signal(false);
  /** Manager (non-admin) viewing an in-scope report → show the blue scope banner. */
  readonly isManager = computed(() => this.auth.isManagerRole && !this.auth.isAdminRole);

  async ngOnInit(): Promise<void> {
    this.userId = this.route.snapshot.paramMap.get('id') ?? '';
    try {
      this.user.set(await this.api.userSummary(this.userId));
      if (this.auth.isAdminRole) {
        const detail = await this.api.get(this.userId);
        this.twoFactor.set(detail.twoFactor ?? null);
        this.canSetPassword.set(detail.canSetPassword ?? false);
      }
    } catch (err) {
      const e = apiError(err);
      if (e.statusCode === 404) { this.notFound.set(true); this.loading.set(false); return; }
      this.error.set(e.message ?? 'Could not load user.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Turn off this person's 2FA (only offered when the API says it's allowed). */
  confirmDisableTwoFactor(): void {
    this.confirm.confirm({
      header: 'Turn off two-factor?',
      message: 'They will sign in with just their password until they turn two-factor on again. They will get an email.',
      acceptLabel: 'Turn off',
      rejectLabel: 'Cancel',
      accept: () => void this.disableTwoFactor(),
    });
  }

  private async disableTwoFactor(): Promise<void> {
    this.twoFactorBusy.set(true);
    try {
      await this.api.disableTwoFactor(this.userId);
      this.twoFactor.set({ enabled: false, adminCanDisable: false });
      this.toast.add({ severity: 'success', summary: 'Two-factor turned off', life: 4000 });
    } catch {
      // The error interceptor already shows the API's message.
    } finally {
      this.twoFactorBusy.set(false);
    }
  }

  // ---- password (BP-1.3) -------------------------------------------------------

  openSetPassword(): void {
    this.pwValue.set('');
    this.pwShow.set(false);
    this.pwMustChange.set(true);
    this.pwError.set(null);
    this.pwModalOpen.set(true);
  }

  closeSetPassword(): void {
    this.pwModalOpen.set(false);
  }

  async saveSetPassword(): Promise<void> {
    if (!this.pwValid() || this.pwSaving()) return;
    this.pwSaving.set(true);
    this.pwError.set(null);
    try {
      const res = await this.api.setPassword(this.userId, this.pwValue(), this.pwMustChange());
      this.pwModalOpen.set(false);
      if (res.activated) {
        const u = this.user();
        if (u) this.user.set({ ...u, status: 'active' });
      }
      this.toast.add({
        severity: 'success',
        summary: 'Password set',
        detail: res.activated
          ? 'They are now active and got an email with the sign-in link. Give them the password yourself.'
          : 'They were signed out and got an email saying you changed it. Give them the new password yourself.',
        life: 6000,
      });
    } catch (err) {
      this.pwError.set(apiError(err).message ?? 'Could not set the password.');
    } finally {
      this.pwSaving.set(false);
    }
  }

  async emailResetLink(): Promise<void> {
    this.resetBusy.set(true);
    try {
      const res = await this.api.resetPassword(this.userId);
      this.toast.add({ severity: 'success', summary: 'Reset link sent', detail: `Sent to ${res.sentTo}.`, life: 5000 });
    } catch {
      // The error interceptor already shows the API's message.
    } finally {
      this.resetBusy.set(false);
    }
  }

  back(): void { void this.router.navigate([this.isManager() ? '/my-team/roster' : '/users']); }
  goRoster(): void { void this.router.navigate(['/my-team/roster']); }
  goManagerHome(): void { void this.router.navigate([this.isManager() ? '/my-team' : '/']); }

  initials(name: string): string { return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.pwModalOpen()) this.closeSetPassword();
  }
}
