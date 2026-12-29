// src/app/features/users/user-invite.component.ts
import { BillingLinkDirective } from '../../shared/billing-link.directive';
import { userLimitMessage } from '../../core/auth/workspace-limits';
import { AuthService } from '../../core/auth/auth.service';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { placeDesignations } from '../../core/tenant/place-designations';
import { AssignableRole, GENDER_OPTIONS, Gender } from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';
import { personNumberHelp, personNumberLabel } from '../../core/tenant/person-number';
import { MessageService } from 'primeng/api';
import { brandText, displayName } from '../../core/brand/brand';

/** Same rule as the API: 8 to 72 characters, a letter and a number. */
export function passwordOk(p: string): boolean {
  return p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);
}

interface SelectOption {
  label: string;
  value: string;
}

/**
 * Invite user form (Module 2). Matches admin-ui-packet/mockups/user-invite-desktop.html.
 * Submits to POST /users: invite email, or a password set now (BP-1.3).
 */
@Component({
  selector: 'app-user-invite',
  imports: [SelectAutoFilterDirective, FormsModule, RouterLink, Select, BillingLinkDirective],
  templateUrl: './user-invite.component.html',
  styleUrl: './user-invite.component.scss',
})
export class UserInviteComponent implements OnInit {
  /** SW60: the name people see, the client's when one is set. */
  protected readonly product = displayName();
  protected readonly numberLabel = personNumberLabel(); // SW53
  protected readonly numberHelp = personNumberHelp();
  private router = inject(Router);
  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);
  /** SW54: Designation is a dropdown of the company's list; null = the normal product, a text field. */
  private designationsApi = placeDesignations() ? inject(DesignationsApiService) : null;
  readonly designationList = this.designationsApi !== null;
  private readonly designationNames = signal<string[]>([]);
  /** The list, and the stored text when it is not in the list. */
  readonly designationOptions = computed(() => {
    const names = this.designationNames(), now = this.designation();
    return (now && !names.includes(now) ? [now, ...names] : names).map((n) => ({ label: n, value: n }));
  });
  private toast = inject(MessageService);
  private auth = inject(AuthService);

  /** User limit reached (BP-1.8): shown before the admin fills anything in. */
  readonly limitMessage = computed(() => userLimitMessage(this.auth.workspace()));
  readonly billingUrl = computed(() => this.auth.workspace()?.billingUrl ?? null);

  readonly deptOptions = signal<SelectOption[]>([]);
  /** LF48: optional reporting manager, from people who hold the Manager role. */
  readonly managerOptions = signal<SelectOption[]>([]);
  readonly managerId = signal<string | null>(null);
  readonly managerHelp = 'Who this person reports to. Their manager sees them in My Team.';

  readonly fullName = signal('');
  readonly email = signal('');
  readonly roleInstructor = signal(false);
  readonly roleManager = signal(false);
  readonly roleAdmin = signal(false);
  readonly department = signal<string | null>(null);
  readonly setAsHead = signal(false);
  readonly designation = signal('');
  readonly employeeId = signal('');
  readonly mobile = signal('');
  /** SW45: male or female. SW49: needed to save; null = not chosen yet. */
  readonly gender = signal<Gender | null>(null);
  readonly genderOptions = GENDER_OPTIONS;
  readonly genderHelp = 'Needed. Choose Male or Female.';

  /** How the person signs in the first time (BP-1.3). */
  readonly signInMode = signal<'invite' | 'password'>('invite');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly mustChange = signal(true);
  readonly passwordValid = computed(() => passwordOk(this.password()));
  /** Something is typed and it breaks the rule: the field and its hint turn red (SW16). */
  readonly passwordBad = computed(() => this.password().length > 0 && !this.passwordValid());

  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  // create-department popup
  readonly deptModalOpen = signal(false);
  readonly dName = signal('');
  readonly dShortCode = signal('');
  readonly dDescription = signal('');
  readonly deptSaving = signal(false);
  readonly deptError = signal<string | null>(null);
  readonly canCreateDept = computed(() => this.dName().trim().length > 0 && !this.deptSaving());

  readonly emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));
  readonly canSubmit = computed(
    () =>
      !this.limitMessage() &&
      this.fullName().trim().length > 0 &&
      this.emailValid() &&
      this.gender() !== null &&
      (this.signInMode() === 'invite' || this.passwordValid()) &&
      !this.submitting(),
  );

  async ngOnInit(): Promise<void> {
    void this.designationsApi?.list().then((r) => this.designationNames.set(r.items.map((d) => d.name))).catch(() => { /* the stored one stays */ });
    void this.auth.loadWorkspaceStatus(); // fresh usage for the limit message (BP-1.8)
    try {
      const res = await this.deptApi.list();
      this.deptOptions.set(res.items.map((d) => ({ label: d.name, value: d.id })));
    } catch {
      /* non-fatal */
    }
    try {
      const managers = await this.api.listAll({ role: 'manager' });
      this.managerOptions.set(managers.map((m) => ({ label: m.name, value: m.id })));
    } catch {
      /* non-fatal: the picker stays empty */
    }
  }

  cancel(): void {
    void this.router.navigate(['/users']);
  }

  openDeptModal(): void {
    this.dName.set('');
    this.dShortCode.set('');
    this.dDescription.set('');
    this.deptError.set(null);
    this.deptModalOpen.set(true);
  }
  closeDeptModal(): void {
    this.deptModalOpen.set(false);
  }
  async createDepartment(): Promise<void> {
    if (!this.canCreateDept()) return;
    this.deptSaving.set(true);
    this.deptError.set(null);
    try {
      const dept = await this.deptApi.create({
        name: this.dName().trim(),
        shortCode: this.dShortCode().trim() || undefined,
        description: this.dDescription().trim() || undefined,
      });
      // add to the dropdown and select it
      this.deptOptions.update((opts) => [...opts, { label: dept.name, value: dept.id }]);
      this.department.set(dept.id);
      this.deptModalOpen.set(false);
    } catch (err) {
      this.deptError.set(apiError(err).message ?? 'Could not create the department.');
    } finally {
      this.deptSaving.set(false);
    }
  }

  async submit(): Promise<void> {
    if (!this.canSubmit()) return;
    this.submitting.set(true);
    this.error.set(null);
    const roles: AssignableRole[] = ['learner'];
    if (this.roleInstructor()) roles.push('instructor');
    if (this.roleManager()) roles.push('manager');
    if (this.roleAdmin()) roles.push('tenant_admin');
    const withPassword = this.signInMode() === 'password';
    try {
      const res = await this.api.create({
        ...(withPassword ? { password: this.password(), mustChangePassword: this.mustChange() } : {}),
        email: this.email().trim(),
        name: this.fullName().trim(),
        roles,
        departmentId: this.department() ?? undefined,
        designation: this.designation().trim() || undefined,
        employeeId: this.employeeId().trim() || undefined,
        mobile: this.mobile().trim() || undefined,
        gender: this.gender() ?? undefined,
        setAsDepartmentHead: this.department() ? this.setAsHead() : undefined,
        managerId: this.managerId() ?? undefined, // LF48
      });
      if (res.existingAccount) {
        this.toast.add({
          severity: 'info',
          summary: 'Invite sent',
          detail:
            brandText('This person already has an ElevityHub login and will use their existing password.') +
            (withPassword ? ' The password you typed was not used.' : ''),
          life: 8000,
        });
      } else if (res.passwordSet) {
        this.toast.add({
          severity: 'success',
          summary: 'Person added',
          detail: 'They got an email with the sign-in link. Give them the password yourself.',
          life: 6000,
        });
      } else {
        this.toast.add({ severity: 'success', summary: 'Invite sent', life: 4000 });
      }
      void this.auth.loadWorkspaceStatus(); // usage changed (banner, BP-1.8)
      void this.router.navigate(['/users']);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not send the invite.');
      this.submitting.set(false);
    }
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.deptModalOpen()) this.closeDeptModal();
  }
}
