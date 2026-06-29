// src/app/features/cohorts/cohort-members.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MultiSelect } from 'primeng/multiselect';
import {
  CohortDto,
  CohortMemberDto,
  CohortsApiService,
} from '../../core/api/cohorts.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { apiError } from '../../core/api/api-error';

interface Option {
  label: string;
  value: string;
}

const ROLE_LABEL: Record<string, string> = {
  tenant_admin: 'Tenant Admin',
  instructor: 'Instructor',
  learner: 'Learner',
};

/**
 * Manage cohort members (Module 2). Matches admin-ui-packet/mockups/cohort-members-desktop.html.
 * Lists members (GET /cohorts/:id/members), adds by user and/or department
 * (POST /cohorts/:id/members), removes (DELETE .../members/:userId).
 */
@Component({
  selector: 'app-cohort-members',
  imports: [FormsModule, RouterLink, MultiSelect],
  templateUrl: './cohort-members.component.html',
  styleUrl: './cohort-members.component.scss',
})
export class CohortMembersComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(CohortsApiService);
  private usersApi = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);

  readonly ROLE_LABEL = ROLE_LABEL;
  readonly cohortId = this.route.snapshot.paramMap.get('id') ?? '';

  readonly cohort = signal<CohortDto | null>(null);
  readonly members = signal<CohortMemberDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly search = signal('');
  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) return this.members();
    return this.members().filter((m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  });

  // Add panel
  readonly showAdd = signal(false);
  readonly userOptions = signal<Option[]>([]);
  readonly deptOptions = signal<Option[]>([]);
  readonly pickedUsers = signal<string[]>([]);
  readonly pickedDepts = signal<string[]>([]);
  readonly adding = signal(false);
  readonly addResult = signal<string | null>(null);
  readonly canAdd = computed(() => (this.pickedUsers().length > 0 || this.pickedDepts().length > 0) && !this.adding());

  async ngOnInit(): Promise<void> {
    await this.reload();
    // Load pickers (best-effort).
    try {
      const [users, depts] = await Promise.all([
        this.usersApi.list({ pageSize: 100, status: 'active,locked,pending_invite' }),
        this.deptApi.list(),
      ]);
      this.userOptions.set(users.items.map((u) => ({ label: `${u.name} · ${u.email}`, value: u.id })));
      this.deptOptions.set(depts.items.map((d) => ({ label: d.name, value: d.id })));
    } catch {
      /* non-fatal */
    }
  }

  private async reload(): Promise<void> {
    this.loading.set(true);
    try {
      const [c, m] = await Promise.all([this.api.get(this.cohortId), this.api.members(this.cohortId)]);
      this.cohort.set(c);
      this.members.set(m.items);
      this.error.set(null);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load members.');
    } finally {
      this.loading.set(false);
    }
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  toggleAdd(): void {
    this.showAdd.update((v) => !v);
    this.addResult.set(null);
  }

  async add(): Promise<void> {
    if (!this.canAdd()) return;
    this.adding.set(true);
    this.addResult.set(null);
    try {
      const res = await this.api.addMembers(this.cohortId, {
        userIds: this.pickedUsers().length ? this.pickedUsers() : undefined,
        departmentIds: this.pickedDepts().length ? this.pickedDepts() : undefined,
      });
      const parts = [`${res.added} added`];
      if (res.alreadyMembers) parts.push(`${res.alreadyMembers} already members`);
      if (res.skippedDeactivated) parts.push(`${res.skippedDeactivated} skipped (deactivated)`);
      this.addResult.set(parts.join(' · '));
      this.pickedUsers.set([]);
      this.pickedDepts.set([]);
      await this.reload();
    } catch (err) {
      this.addResult.set(apiError(err).message ?? 'Could not add members.');
    } finally {
      this.adding.set(false);
    }
  }

  async remove(m: CohortMemberDto): Promise<void> {
    try {
      await this.api.removeMember(this.cohortId, m.id);
      await this.reload();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not remove member.');
    }
  }
}
