// src/app/features/users/users.component.ts
import { TitleCasePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { AssignableRole, UserDto } from '../../core/api/org.types';

type SortKey = 'name' | 'status' | 'lastLogin';
type SortDir = 'asc' | 'desc';

interface SelectOption<T> {
  label: string;
  value: T;
}

const ROLE_LABEL: Record<AssignableRole, string> = {
  tenant_admin: 'Tenant Admin',
  instructor: 'Instructor',
  learner: 'Learner',
};

// sort key → backend sort field
const SORT_FIELD: Record<SortKey, string> = {
  name: 'name',
  status: 'status',
  lastLogin: 'lastLoginAt',
};

/**
 * Users list (Module 2). Matches admin-ui-packet/mockups/users-list-desktop.html.
 * Server-side filter/search/sort/paginate via GET /users.
 */
@Component({
  selector: 'app-users',
  imports: [SelectAutoFilterDirective, TitleCasePipe, FormsModule, RouterLink, Select, ConfirmDialog],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent {
  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);
  private confirm = inject(ConfirmationService);

  readonly ROLE_LABEL = ROLE_LABEL;

  readonly roleOptions: SelectOption<'all' | AssignableRole>[] = [
    { label: 'All roles', value: 'all' },
    { label: 'Tenant Admin', value: 'tenant_admin' },
    { label: 'Instructor', value: 'instructor' },
    { label: 'Learner', value: 'learner' },
  ];
  readonly pageSizeOptions: SelectOption<number>[] = [
    { label: '25 per page', value: 25 },
    { label: '50 per page', value: 50 },
    { label: '100 per page', value: 100 },
  ];
  readonly deptOptions = signal<SelectOption<string>[]>([{ label: 'All departments', value: 'all' }]);

  // ---- query state (drives reload) ----
  readonly search = signal('');
  readonly roleFilter = signal<'all' | AssignableRole>('all');
  readonly deptFilter = signal<'all' | string>('all');
  readonly showDeactivated = signal(false);
  readonly sortKey = signal<SortKey>('name');
  readonly sortDir = signal<SortDir>('asc');
  readonly pageSize = signal(25);
  readonly page = signal(1);

  // ---- results ----
  readonly rows = signal<UserDto[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly openMenuId = signal<string | null>(null);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly rangeStart = computed(() => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1));
  readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  readonly pageNumbers = computed(() => Array.from({ length: this.totalPages() }, (_, i) => i + 1));

  constructor() {
    void this.loadDepartments();
    // Reload whenever any query signal changes.
    effect(() => {
      const query = {
        page: this.page(),
        pageSize: this.pageSize(),
        sort: `${SORT_FIELD[this.sortKey()]}:${this.sortDir()}`,
        q: this.search().trim() || undefined,
        role: this.roleFilter() === 'all' ? undefined : this.roleFilter(),
        departmentId: this.deptFilter() === 'all' ? undefined : this.deptFilter(),
        status: this.showDeactivated() ? 'active,locked,pending_invite,deactivated' : undefined,
      };
      void this.load(query);
    });
  }

  private async load(query: Record<string, unknown>): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.list(query);
      this.rows.set(res.items);
      this.total.set(res.totalItems);
      this.error.set(null);
    } catch {
      this.error.set('Could not load users.');
    } finally {
      this.loading.set(false);
    }
  }

  private async loadDepartments(): Promise<void> {
    try {
      const res = await this.deptApi.list();
      this.deptOptions.set([
        { label: 'All departments', value: 'all' },
        ...res.items.map((d) => ({ label: d.name, value: d.id })),
      ]);
    } catch {
      /* non-fatal */
    }
  }

  lastLoginLabel(u: UserDto): string {
    if (!u.lastLoginAt) return 'Never';
    const diffMs = Date.now() - new Date(u.lastLoginAt).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
    return new Date(u.lastLoginAt).toLocaleDateString();
  }

  // ---- handlers ----
  onSearch(value: string): void { this.search.set(value); this.page.set(1); }
  clearSearch(): void { this.search.set(''); this.page.set(1); }
  setRole(value: string): void { this.roleFilter.set(value as 'all' | AssignableRole); this.page.set(1); }
  setDept(value: string): void { this.deptFilter.set(value); this.page.set(1); }
  toggleDeactivated(): void { this.showDeactivated.update((v) => !v); this.page.set(1); }
  clearFilters(): void {
    this.search.set(''); this.roleFilter.set('all'); this.deptFilter.set('all');
    this.showDeactivated.set(false); this.page.set(1);
  }
  toggleSort(key: SortKey): void {
    if (this.sortKey() === key) this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { this.sortKey.set(key); this.sortDir.set('asc'); }
  }
  setPageSize(value: number): void { this.pageSize.set(value); this.page.set(1); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) this.page.set(p); }
  toggleMenu(id: string): void { this.openMenuId.update((cur) => (cur === id ? null : id)); }

  deactivate(u: UserDto): void {
    this.openMenuId.set(null);
    this.confirm.confirm({
      header: 'Deactivate user?',
      message: `Deactivate ${u.name}? They'll be signed out immediately and can't log in until reactivated. Their data and enrolments are kept.`,
      acceptLabel: 'Deactivate',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try { await this.api.deactivate(u.id); this.reload(); } catch { /* surfaced elsewhere */ }
      },
    });
  }
  async reactivate(u: UserDto): Promise<void> {
    this.openMenuId.set(null);
    try { await this.api.reactivate(u.id); this.reload(); } catch { /* */ }
  }
  async resendInvite(u: UserDto): Promise<void> {
    this.openMenuId.set(null);
    try { await this.api.resendInvite(u.id); } catch { /* */ }
  }

  private reload(): void {
    // Nudge the effect by re-setting page to itself via a no-op signal change.
    this.page.set(this.page());
    void this.load({
      page: this.page(),
      pageSize: this.pageSize(),
      sort: `${SORT_FIELD[this.sortKey()]}:${this.sortDir()}`,
      q: this.search().trim() || undefined,
      role: this.roleFilter() === 'all' ? undefined : this.roleFilter(),
      departmentId: this.deptFilter() === 'all' ? undefined : this.deptFilter(),
      status: this.showDeactivated() ? 'active,locked,pending_invite,deactivated' : undefined,
    });
  }
}
