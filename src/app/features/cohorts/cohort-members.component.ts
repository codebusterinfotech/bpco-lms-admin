// src/app/features/cohorts/cohort-members.component.ts
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CohortDto,
  CohortMemberDto,
  CohortsApiService,
} from '../../core/api/cohorts.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { PEOPLE_SHOWN, PeopleSearch } from '../../shared/people-search';
import { apiError } from '../../core/api/api-error';
import { personNumberText } from '../../core/tenant/person-number';
import * as dates from '../../shared/format/dates';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';
import { ROLE_LABEL } from '../../shared/people-labels';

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
export class CohortMembersComponent implements OnInit, OnDestroy {
  protected readonly numberText = personNumberText(); // SW53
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
  /** SW36: people for the picker, searched on the server; asked for when the window opens. */
  readonly users = new PeopleSearch(this.usersApi, 'active,locked,pending_invite');
  readonly PEOPLE_SHOWN = PEOPLE_SHOWN;
  readonly allDepts = signal<PickDept[]>([]);
  /** The picked people themselves: a later search may not list them any more. */
  readonly stagedUserChips = signal<PickUser[]>([]);
  readonly stagedUserIds = computed(() => this.stagedUserChips().map((u) => u.id));
  readonly stagedDeptIds = signal<string[]>([]);
  readonly adding = signal(false);
  readonly addError = signal<string | null>(null);

  readonly memberIds = computed(() => new Set(this.members().map((m) => m.id)));

  readonly pickedUsers = computed<PickUser[]>(() =>
    this.users.people().map((u) => ({ id: u.id, name: u.name, email: u.email, dept: u.department?.name ?? null })),
  );
  readonly pickedDepts = computed(() => {
    const q = this.pickerSearch().trim().toLowerCase();
    return this.allDepts().filter((d) => !q || d.name.toLowerCase().includes(q));
  });

  readonly stagedDeptChips = computed(() =>
    this.stagedDeptIds()
      .map((id) => this.allDepts().find((d) => d.id === id))
      .filter((d): d is PickDept => !!d),
  );
  readonly stagedCount = computed(() => this.stagedUserIds().length + this.stagedDeptIds().length);

  async ngOnInit(): Promise<void> {
    await this.reload();
    try {
      const depts = await this.deptApi.list();
      this.allDepts.set(depts.items.map((d) => ({ id: d.id, name: d.name, count: d.userCount })));
    } catch {
      /* non-fatal */
    }
  }

  ngOnDestroy(): void { this.users.stop(); }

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
    this.stagedUserChips.set([]);
    void this.users.load();
    this.stagedDeptIds.set([]);
    this.pickerSearch.set('');
    this.tab.set('users');
    this.addError.set(null);
    this.modalOpen.set(true);
  }
  closeModal(): void { this.modalOpen.set(false); }
  onPickerSearch(value: string): void {
    this.pickerSearch.set(value);
    if (this.tab() === 'users') this.users.typed(value);
  }
  /** The two lists share the search box; it starts empty in each. */
  setTab(tab: 'users' | 'departments'): void {
    if (this.tab() === tab) return;
    this.tab.set(tab);
    this.pickerSearch.set('');
    if (tab === 'users') void this.users.load();
  }

  isStagedUser(id: string): boolean { return this.stagedUserIds().includes(id); }
  isStagedDept(id: string): boolean { return this.stagedDeptIds().includes(id); }

  toggleUser(u: PickUser): void {
    if (this.memberIds().has(u.id)) return; // already a member
    this.stagedUserChips.update((list) => (list.some((x) => x.id === u.id) ? list.filter((x) => x.id !== u.id) : [...list, u]));
  }
  toggleDept(d: PickDept): void {
    this.stagedDeptIds.update((ids) => (ids.includes(d.id) ? ids.filter((x) => x !== d.id) : [...ids, d.id]));
  }
  removeStagedUser(id: string): void { this.stagedUserChips.update((list) => list.filter((x) => x.id !== id)); }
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
