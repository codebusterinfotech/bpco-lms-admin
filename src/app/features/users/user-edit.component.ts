// src/app/features/users/user-edit.component.ts
import { TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { AssignableRole, UserStatus } from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';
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
  imports: [SelectAutoFilterDirective, TitleCasePipe, FormsModule, RouterLink, Select, UserTabsComponent],
  templateUrl: './user-edit.component.html',
  styleUrl: './user-edit.component.scss',
})
export class UserEditComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);

  readonly userId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly deptOptions = signal<SelectOption[]>([]);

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
  readonly employeeId = signal('');
  readonly mobile = signal('');

  // Phase 1.5 read-only + account metadata.
  readonly reportingManager = signal('—');
  readonly isDepartmentHead = signal('No');
  readonly meta = signal({ lastLogin: '—', lastLoginFrom: '—', invitedBy: '—', joined: '—' });

  readonly emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));
  readonly canSubmit = computed(() => this.fullName().trim().length > 0 && this.emailValid() && !this.submitting());

  async ngOnInit(): Promise<void> {
    try {
      const [u, depts] = await Promise.all([this.api.get(this.userId), this.deptApi.list()]);
      this.deptOptions.set(depts.items.map((d) => ({ label: d.name, value: d.id })));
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
      this.reportingManager.set(u.manager?.name ?? 'None');
      this.isDepartmentHead.set(u.isDepartmentHead ? 'Yes' : 'No');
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

  cancel(): void {
    void this.router.navigate(['/users']);
  }

  async deactivate(): Promise<void> {
    try {
      await this.api.deactivate(this.userId);
      void this.router.navigate(['/users']);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not deactivate the user.');
    }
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
      });
      void this.router.navigate(['/users']);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save changes.');
      this.submitting.set(false);
    }
  }
}
