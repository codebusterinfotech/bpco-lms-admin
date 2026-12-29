// src/app/features/users/user-edit.component.ts
import { TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { deactivateOneMessage } from '../../shared/people-labels';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { UsersApiService } from '../../core/api/users.api.service';
import { UserDesignationsDto } from '../../core/api/user-designations.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { placeDesignations } from '../../core/tenant/place-designations';
import { AssignableRole, GENDER_OPTIONS, Gender, UserStatus } from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';
import { personNumberHelp, personNumberLabel } from '../../core/tenant/person-number';
import { UserTabsComponent } from './user-tabs.component';
import * as dates from '../../shared/format/dates';

interface SelectOption {
  label: string;
  value: string;
}

/**
 * Edit user form (Module 2). Matches admin-ui-packet/mockups/user-edit-desktop.html.
 * Loads GET /users/:id, submits PATCH /users/:id, deactivates via the action.
 */
@Component({
  selector: 'app-user-edit',
  imports: [SelectAutoFilterDirective, TitleCasePipe, FormsModule, RouterLink, Select, UserTabsComponent, ConfirmDialog],
  templateUrl: './user-edit.component.html',
  styleUrl: './user-edit.component.scss',
})
export class UserEditComponent implements OnInit {
  protected readonly numberLabel = personNumberLabel(); // SW53
  protected readonly numberHelp = personNumberHelp();
  private router = inject(Router);
  private route = inject(ActivatedRoute);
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
  private confirm = inject(ConfirmationService);

  readonly userId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly deptOptions = signal<SelectOption[]>([]);
  /** LF48: people who hold the Manager role (not this person). */
  readonly managerOptions = signal<SelectOption[]>([]);
  readonly managerId = signal<string | null>(null);
  readonly managerHelp = 'Who this person reports to. Their manager sees them in My Team.';

  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  readonly status = signal<UserStatus>('active');
  readonly fullName = signal('');
  readonly email = signal('');
  readonly originalEmail = signal('');
  readonly roleInstructor = signal(false);
  readonly roleManager = signal(false);
  readonly roleAdmin = signal(false);
  readonly department = signal<string | null>(null);
  readonly designation = signal('');
  /** SW48: the person's designations by place; the highest one is shown. */
  private readonly heldPlaces = signal<string[]>([]);
  readonly designationByPlace = computed(() => this.heldPlaces().length > 0);
  /** SW54: one can be changed here, in its place; with several it is not clear which one is meant. */
  readonly designationHelp = computed(() => {
    const places = this.heldPlaces();
    if (places.length > 1) return `This person has ${places.length} designations; the highest is shown. Change them on the Designations tab.`;
    return places.length ? `Held in ${places[0]}. Another choice replaces it there when you save. Add more on the Designations tab.` : 'To give it in a mandal or another place, use the Designations tab.';
  });
  readonly designationLocked = computed(() => this.heldPlaces().length > 1);
  readonly employeeId = signal('');
  readonly mobile = signal('');
  /** SW45: male or female. SW49: needed to save; null = not chosen yet. */
  readonly gender = signal<Gender | null>(null);
  readonly genderOptions = GENDER_OPTIONS;
  readonly genderHelp = 'Needed. Choose Male or Female.';

  // Account metadata.
  /** LF48 part 2: read-only; the head is set per department on the Departments page. */
  readonly departmentHeadText = signal('Not a department head');
  readonly departmentHeadHelp = 'Each department has one head, chosen on the Departments page.';
  readonly meta = signal({ lastLogin: '—', lastLoginFrom: '—', invitedBy: '—', joined: '—' });

  readonly emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));
  readonly canSubmit = computed(() => this.fullName().trim().length > 0 && this.emailValid() && this.gender() !== null && !this.submitting());

  async ngOnInit(): Promise<void> {
    void this.designationsApi?.list().then((r) => this.designationNames.set(r.items.map((d) => d.name))).catch(() => { /* the stored one stays */ });
    try {
      const [u, depts, managers] = await Promise.all([
        this.api.get(this.userId),
        this.deptApi.list(),
        this.api.listAll({ role: 'manager' }),
      ]);
      this.deptOptions.set(depts.items.map((d) => ({ label: d.name, value: d.id })));
      const opts = managers.filter((m) => m.id !== this.userId).map((m) => ({ label: m.name, value: m.id }));
      // Keep the current manager visible even if they no longer hold the role.
      if (u.manager && !opts.some((o) => o.value === u.manager!.id)) opts.unshift({ label: u.manager.name, value: u.manager.id });
      this.managerOptions.set(opts);
      this.managerId.set(u.manager?.id ?? null);
      this.status.set(u.status);
      this.fullName.set(u.name);
      this.email.set(u.email);
      this.originalEmail.set(u.email);
      this.roleInstructor.set(u.roles.includes('instructor'));
      this.roleManager.set(u.roles.includes('manager'));
      this.roleAdmin.set(u.roles.includes('tenant_admin'));
      this.department.set(u.department?.id ?? null);
      this.designation.set(u.designation ?? '');
      this.employeeId.set(u.employeeId ?? '');
      this.mobile.set(u.mobile ?? '');
      this.gender.set(u.gender ?? null);
      const heads = (u.headOfDepartments ?? []).map((d) => d.name);
      this.departmentHeadText.set(heads.length ? `Head of ${heads.join(', ')}` : 'Not a department head');
      this.meta.set({
        lastLogin: dates.formatDateTime(u.lastLoginAt, 'Never'), // LF44
        lastLoginFrom: u.lastLoginCountry ?? '—',
        invitedBy: u.invitedBy?.name ?? '—',
        joined: dates.formatDate(u.joiningDate, '—'),
      });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load the user.');
    } finally {
      this.loading.set(false);
    }
  }

  onDesignations(d: UserDesignationsDto): void {
    const was = this.designationByPlace();
    this.heldPlaces.set(d.items.map((i) => i.place.name));
    if (was || d.items.length > 0) this.designation.set(d.designation ?? '');
  }

  cancel(): void {
    void this.router.navigate(['/users']);
  }

  /** OP157: asks first, with the same words as the Users list (it used to deactivate at once). */
  deactivate(): void {
    this.confirm.confirm({
      header: 'Deactivate user?',
      message: deactivateOneMessage(this.fullName()),
      acceptLabel: 'Deactivate', rejectLabel: 'Cancel', acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.api.deactivate(this.userId);
          void this.router.navigate(['/users']);
        } catch (err) {
          this.error.set(apiError(err).message ?? 'Could not deactivate the user.');
        }
      },
    });
  }

  async save(): Promise<void> {
    if (!this.canSubmit()) return;
    this.submitting.set(true);
    this.error.set(null);
    const roles: AssignableRole[] = ['learner'];
    if (this.roleInstructor()) roles.push('instructor');
    if (this.roleManager()) roles.push('manager');
    if (this.roleAdmin()) roles.push('tenant_admin');
    try {
      await this.api.update(this.userId, {
        name: this.fullName().trim(),
        email: this.email().trim() !== this.originalEmail() ? this.email().trim() : undefined,
        roles,
        departmentId: this.department(),
        designation: this.designation().trim() || null,
        employeeId: this.employeeId().trim() || null,
        mobile: this.mobile().trim() || null,
        gender: this.gender(),
        managerId: this.managerId(), // LF48
      });
      void this.router.navigate(['/users']);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save changes.');
      this.submitting.set(false);
    }
  }
}
