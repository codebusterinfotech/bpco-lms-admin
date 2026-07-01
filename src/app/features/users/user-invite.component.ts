// src/app/features/users/user-invite.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { AssignableRole } from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';

interface SelectOption {
  label: string;
  value: string;
}

/**
 * Invite user form (Module 2). Matches admin-ui-packet/mockups/user-invite-desktop.html.
 * Submits to POST /users (create + invite).
 */
@Component({
  selector: 'app-user-invite',
  imports: [SelectAutoFilterDirective, FormsModule, RouterLink, Select],
  templateUrl: './user-invite.component.html',
  styleUrl: './user-invite.component.scss',
})
export class UserInviteComponent implements OnInit {
  private router = inject(Router);
  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);

  readonly deptOptions = signal<SelectOption[]>([]);

  readonly fullName = signal('');
  readonly email = signal('');
  readonly roleInstructor = signal(false);
  readonly roleAdmin = signal(false);
  readonly department = signal<string | null>(null);
  readonly setAsHead = signal(false);
  readonly designation = signal('');
  readonly employeeId = signal('');
  readonly mobile = signal('');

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
  readonly canSubmit = computed(() => this.fullName().trim().length > 0 && this.emailValid() && !this.submitting());

  async ngOnInit(): Promise<void> {
    try {
      const res = await this.deptApi.list();
      this.deptOptions.set(res.items.map((d) => ({ label: d.name, value: d.id })));
    } catch {
      /* non-fatal */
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
    if (this.roleAdmin()) roles.push('tenant_admin');
    try {
      await this.api.create({
        email: this.email().trim(),
        name: this.fullName().trim(),
        roles,
        departmentId: this.department() ?? undefined,
        designation: this.designation().trim() || undefined,
        employeeId: this.employeeId().trim() || undefined,
        mobile: this.mobile().trim() || undefined,
        setAsDepartmentHead: this.department() ? this.setAsHead() : undefined,
      });
      void this.router.navigate(['/users']);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not send the invite.');
      this.submitting.set(false);
    }
  }
}
