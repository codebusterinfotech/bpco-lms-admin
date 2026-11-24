// src/app/features/cohorts/cohort-members.component.ts
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CohortDto,
  CohortMemberDto,
  CohortsApiService,
} from '../../core/api/cohorts.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { apiError } from '../../core/api/api-error';
import * as dates from '../../shared/format/dates';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface PickUser {
  id: string;
  name: string;
  email: string;
  dept: string | null;
}
interface PickDept {
  id: string;
  name: string;
  count: number;
}

const ROLE_LABEL: Record<string, string> = {
  tenant_admin: 'Workspace Admin',
  instructor: 'Instructor',
  learner: 'Learner',
};

/**
 * Manage cohort members (Module 2). Matches admin-ui-packet/mockups/cohort-members-desktop.html
 * including the two-pane "Add members" modal (Users/Departments picker + staging).
 */
@Component({
  selector: 'app-cohort-members',
  imports: [KeyActivateDirective, FormsModule, RouterLink],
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

  // ---- Add-members modal ----
  readonly modalOpen = signal(false);
  readonly tab = signal<'users' | 'departments'>('users');
  readonly pickerSearch = signal('');
  readonly allUsers = signal<PickUser[]>([]);
  readonly allDepts = signal<PickDept[]>([]);
  readonly stagedUserIds = signal<string[]>([]);
  readonly stagedDeptIds = signal<string[]>([]);
  readonly adding = signal(false);
  readonly addError = signal<string | null>(null);

  readonly memberIds = computed(() => new Set(this.members().map((m) => m.id)));

  readonly pickedUsers = computed(() => {
    const q = this.pickerSearch().trim().toLowerCase();
    return this.allUsers().filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  });
  readonly pickedDepts = computed(() => {
    const q = this.pickerSearch().trim().toLowerCase();
    return this.allDepts().filter((d) => !q || d.name.toLowerCase().includes(q));
  });

  readonly stagedUserChips = computed(() =>
    this.stagedUserIds()
      .map((id) => this.allUsers().find((u) => u.id === id))
      .filter((u): u is PickUser => !!u),
  );
  readonly stagedDeptChips = computed(() =>
    this.stagedDeptIds()
      .map((id) => this.allDepts().find((d) => d.id === id))
      .filter((d): d is PickDept => !!d),
  );
  readonly stagedCount = computed(() => this.stagedUserIds().length + this.stagedDeptIds().length);

  async ngOnInit(): Promise<void> {
    await this.reload();
    try {
      const [users, depts] = await Promise.all([
        this.usersApi.list({ pageSize: 100, status: 'active,locked,pending_invite' }),
        this.deptApi.list(),
      ]);
      this.allUsers.set(users.items.map((u) => ({ id: u.id, name: u.name, email: u.email, dept: u.department?.name ?? null })));
      this.allDepts.set(depts.items.map((d) => ({ id: d.id, name: d.name, count: d.userCount })));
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
    return dates.formatDate(iso); // LF44
  }

  // ---- modal interactions ----
  openModal(): void {
    this.stagedUserIds.set([]);
    this.stagedDeptIds.set([]);
    this.pickerSearch.set('');
    this.tab.set('users');
    this.addError.set(null);
    this.modalOpen.set(true);
  }
  closeModal(): void { this.modalOpen.set(false); }

  isStagedUser(id: string): boolean { return this.stagedUserIds().includes(id); }
  isStagedDept(id: string): boolean { return this.stagedDeptIds().includes(id); }

  toggleUser(u: PickUser): void {
    if (this.memberIds().has(u.id)) return; // already a member
    this.stagedUserIds.update((ids) => (ids.includes(u.id) ? ids.filter((x) => x !== u.id) : [...ids, u.id]));
  }
  toggleDept(d: PickDept): void {
    this.stagedDeptIds.update((ids) => (ids.includes(d.id) ? ids.filter((x) => x !== d.id) : [...ids, d.id]));
  }
  removeStagedUser(id: string): void { this.stagedUserIds.update((ids) => ids.filter((x) => x !== id)); }
  removeStagedDept(id: string): void { this.stagedDeptIds.update((ids) => ids.filter((x) => x !== id)); }

  async confirmAdd(): Promise<void> {
    if (this.stagedCount() === 0 || this.adding()) return;
    this.adding.set(true);
    this.addError.set(null);
    try {
      await this.api.addMembers(this.cohortId, {
        userIds: this.stagedUserIds().length ? this.stagedUserIds() : undefined,
        departmentIds: this.stagedDeptIds().length ? this.stagedDeptIds() : undefined,
      });
      this.modalOpen.set(false);
      await this.reload();
    } catch (err) {
      this.addError.set(apiError(err).message ?? 'Could not add members.');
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

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.modalOpen()) this.closeModal();
  }
}
