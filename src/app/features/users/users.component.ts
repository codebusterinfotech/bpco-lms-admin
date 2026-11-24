// src/app/features/users/users.component.ts
import { TitleCasePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { UsersApiService } from '../../core/api/users.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { CoursesApiService } from '../../core/api/courses.api.service';
import { AssignableRole, UserDto, BulkAction } from '../../core/api/org.types';
import { BulkUserModalComponent } from './bulk-user-modal.component';
import { apiError } from '../../core/api/api-error';
import * as dates from '../../shared/format/dates';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

type SortKey = 'name' | 'status' | 'lastLogin';
type SortDir = 'asc' | 'desc';

interface SelectOption<T> { label: string; value: T; }

const ROLE_LABEL: Record<AssignableRole, string> = {
  tenant_admin: 'Workspace Admin',
  manager: 'Manager',
  instructor: 'Instructor',
  learner: 'Learner',
};
const SORT_FIELD: Record<SortKey, string> = { name: 'name', status: 'status', lastLogin: 'lastLoginAt' };
const COLS_KEY = 'users-list-columns';

/** Users list (M2) extended with M5 §1 filters/columns + §2 bulk actions (mockup 01). */
@Component({
  selector: 'app-users',
  imports: [KeyActivateDirective, SelectAutoFilterDirective, TitleCasePipe, FormsModule, RouterLink, Select, ConfirmDialog, BulkUserModalComponent],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent {
  private api = inject(UsersApiService);
  private deptApi = inject(DepartmentsApiService);
  private coursesApi = inject(CoursesApiService);
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);

  readonly ROLE_LABEL = ROLE_LABEL;

  readonly roleOptions: SelectOption<'all' | AssignableRole>[] = [
    { label: 'All roles', value: 'all' },
    { label: 'Workspace Admin', value: 'tenant_admin' },
    { label: 'Manager', value: 'manager' },
    { label: 'Instructor', value: 'instructor' },
    { label: 'Learner', value: 'learner' },
  ];
  readonly pageSizeOptions: SelectOption<number>[] = [
    { label: '25 per page', value: 25 },
    { label: '50 per page', value: 50 },
    { label: '100 per page', value: 100 },
  ];
  readonly enrolmentStatusOptions: SelectOption<string>[] = [
    { label: 'Any enrolment', value: 'any' },
    { label: 'Active', value: 'active' },
    { label: 'Completed', value: 'completed' },
    { label: 'Overdue', value: 'overdue' },
    { label: 'Not enrolled in any', value: 'not_enrolled_in_any' },
  ];
  readonly deptOptions = signal<SelectOption<string>[]>([{ label: 'All departments', value: 'all' }]);
  readonly courseOptions = signal<SelectOption<string>[]>([{ label: 'Any course', value: 'all' }]);
  readonly managerOptions = signal<SelectOption<string>[]>([{ label: 'All managers', value: 'all' }]);

  // ---- basic query state ----
  readonly search = signal('');
  readonly roleFilter = signal<'all' | AssignableRole>('all');
  readonly deptFilter = signal<'all' | string>('all');
  readonly showDeactivated = signal(false);
  readonly sortKey = signal<SortKey>('name');
  readonly sortDir = signal<SortDir>('asc');
  readonly pageSize = signal(25);
  readonly page = signal(1);

  // ---- M5 advanced filters ----
  readonly advancedOpen = signal(false);
  readonly enrolmentStatus = signal<string>('any');
  readonly courseFilter = signal<'all' | string>('all');
  readonly managerFilter = signal<'all' | string>('all');
  readonly progressMin = signal<number | null>(null);
  readonly progressMax = signal<number | null>(null);
  /** Progress range only applies once a course is picked (backend requires it). */
  readonly progressEnabled = computed(() => this.courseFilter() !== 'all');

  // ---- M5 aggregate columns (persisted) ----
  readonly showColumns = signal<boolean>(this.readColsPref());
  readonly advancedCount = computed(() =>
    (this.enrolmentStatus() !== 'any' ? 1 : 0) + (this.courseFilter() !== 'all' ? 1 : 0) + (this.managerFilter() !== 'all' ? 1 : 0)
    + ((this.progressEnabled() && (this.progressMin() != null || this.progressMax() != null)) ? 1 : 0),
  );

  // ---- selection ----
  readonly selected = signal<Set<string>>(new Set());
  readonly actionsOpen = signal(false);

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
  readonly allVisibleSelected = computed(() => this.rows().length > 0 && this.rows().every((u) => this.selected().has(u.id)));
  readonly partialSelected = computed(() => this.selected().size > 0 && !this.allVisibleSelected());
  readonly colspan = computed(() => 6 + (this.showColumns() ? 4 : 0) + 1);

  constructor() {
    void this.loadDepartments();
    effect(() => {
      const query = {
        page: this.page(),
        pageSize: this.pageSize(),
        sort: `${SORT_FIELD[this.sortKey()]}:${this.sortDir()}`,
        q: this.search().trim() || undefined,
        role: this.roleFilter() === 'all' ? undefined : this.roleFilter(),
        departmentId: this.deptFilter() === 'all' ? undefined : this.deptFilter(),
        status: this.showDeactivated() ? 'active,locked,pending_invite,deactivated' : undefined,
        enrolmentStatus: this.enrolmentStatus() === 'any' ? undefined : this.enrolmentStatus(),
        enrolledInCourseId: this.courseFilter() === 'all' ? undefined : this.courseFilter(),
        managerId: this.managerFilter() === 'all' ? undefined : this.managerFilter(),
        progressMin: this.progressEnabled() && this.progressMin() != null ? this.progressMin()! : undefined,
        progressMax: this.progressEnabled() && this.progressMax() != null ? this.progressMax()! : undefined,
        includeColumns: this.showColumns() ? 'active_count,completed_count,overdue_count,last_activity' : undefined,
      };
      void this.load(query);
    });
  }

  private currentQuery(): Record<string, unknown> {
    return {
      page: this.page(), pageSize: this.pageSize(),
      sort: `${SORT_FIELD[this.sortKey()]}:${this.sortDir()}`,
      q: this.search().trim() || undefined,
      role: this.roleFilter() === 'all' ? undefined : this.roleFilter(),
      departmentId: this.deptFilter() === 'all' ? undefined : this.deptFilter(),
      status: this.showDeactivated() ? 'active,locked,pending_invite,deactivated' : undefined,
      enrolmentStatus: this.enrolmentStatus() === 'any' ? undefined : this.enrolmentStatus(),
      enrolledInCourseId: this.courseFilter() === 'all' ? undefined : this.courseFilter(),
      managerId: this.managerFilter() === 'all' ? undefined : this.managerFilter(),
      progressMin: this.progressEnabled() && this.progressMin() != null ? this.progressMin()! : undefined,
      progressMax: this.progressEnabled() && this.progressMax() != null ? this.progressMax()! : undefined,
      includeColumns: this.showColumns() ? 'active_count,completed_count,overdue_count,last_activity' : undefined,
    };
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
      this.deptOptions.set([{ label: 'All departments', value: 'all' }, ...res.items.map((d) => ({ label: d.name, value: d.id }))]);
    } catch { /* non-fatal */ }
  }

  private loadedAdvanced = false;
  async openAdvanced(): Promise<void> {
    this.advancedOpen.update((v) => !v);
    if (this.advancedOpen() && !this.loadedAdvanced) {
      this.loadedAdvanced = true;
      try {
        const courses = await this.coursesApi.list({ status: 'published', limit: 100 } as never);
        const items = (courses as { items?: { id: string; title: string }[] }).items ?? [];
        this.courseOptions.set([{ label: 'Any course', value: 'all' }, ...items.map((c) => ({ label: c.title, value: c.id }))]);
      } catch { /* non-fatal */ }
      try {
        const mgrs = await this.api.list({ role: 'manager', pageSize: 100 });
        this.managerOptions.set([{ label: 'All managers', value: 'all' }, ...mgrs.items.map((u) => ({ label: u.name, value: u.id }))]);
      } catch { /* non-fatal */ }
    }
  }

  // ---- basic handlers ----
  onSearch(value: string): void { this.search.set(value); this.page.set(1); }
  clearSearch(): void { this.search.set(''); this.page.set(1); }
  setRole(value: string): void { this.roleFilter.set(value as 'all' | AssignableRole); this.page.set(1); }
  setDept(value: string): void { this.deptFilter.set(value); this.page.set(1); }
  toggleDeactivated(): void { this.showDeactivated.update((v) => !v); this.page.set(1); }
  setEnrolmentStatus(v: string): void { this.enrolmentStatus.set(v); this.page.set(1); }
  setCourse(v: string): void { this.courseFilter.set(v); if (v === 'all') { this.progressMin.set(null); this.progressMax.set(null); } this.page.set(1); }
  setManager(v: string): void { this.managerFilter.set(v); this.page.set(1); }
  onProgress(which: 'min' | 'max', v: unknown): void {
    const n = v === '' || v == null ? null : Math.max(0, Math.min(100, Number(v)));
    (which === 'min' ? this.progressMin : this.progressMax).set(n);
    this.page.set(1);
  }
  toggleColumns(): void { const next = !this.showColumns(); this.showColumns.set(next); try { localStorage.setItem(COLS_KEY, String(next)); } catch { /* */ } }
  private readColsPref(): boolean { try { return localStorage.getItem(COLS_KEY) === 'true'; } catch { return false; } }

  clearFilters(): void {
    this.search.set(''); this.roleFilter.set('all'); this.deptFilter.set('all');
    this.showDeactivated.set(false); this.enrolmentStatus.set('any'); this.courseFilter.set('all');
    this.managerFilter.set('all'); this.progressMin.set(null); this.progressMax.set(null); this.page.set(1);
  }
  toggleSort(key: SortKey): void {
    if (this.sortKey() === key) this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { this.sortKey.set(key); this.sortDir.set('asc'); }
  }
  setPageSize(value: number): void { this.pageSize.set(value); this.page.set(1); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) this.page.set(p); }
  toggleMenu(id: string): void { this.openMenuId.update((cur) => (cur === id ? null : id)); }

  // ---- selection ----
  isSelected(id: string): boolean { return this.selected().has(id); }
  toggleRow(id: string): void {
    const next = new Set(this.selected());
    next.has(id) ? next.delete(id) : next.add(id);
    this.selected.set(next);
  }
  toggleAll(): void {
    const next = new Set(this.selected());
    if (this.allVisibleSelected()) this.rows().forEach((u) => next.delete(u.id));
    else this.rows().forEach((u) => next.add(u.id));
    this.selected.set(next);
  }
  clearSelection(): void { this.selected.set(new Set()); this.actionsOpen.set(false); }

  // ---- bulk actions (§2) ----
  private uuid(): string {
    return (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16); });
  }
  private async runBulk(action: BulkAction, params: Record<string, unknown>): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length) return;
    try {
      const res = await this.api.bulkAction(ids, action, params, this.uuid());
      this.toast.add({ severity: 'success', summary: 'Bulk action complete', detail: `${res.succeeded} succeeded, ${res.skipped} skipped, ${res.failed} failed`, life: 4000 });
      this.clearSelection();
      void this.load(this.currentQuery());
    } catch {
      this.toast.add({ severity: 'error', summary: 'Bulk action failed', life: 4000 });
    }
  }
  bulkActivate(): void {
    this.actionsOpen.set(false);
    this.confirm.confirm({
      header: 'Activate users?', message: `Activate ${this.selected().size} selected user(s)?`,
      acceptLabel: 'Activate', rejectLabel: 'Cancel',
      accept: () => void this.runBulk('activate', {}),
    });
  }
  bulkDeactivate(): void {
    this.actionsOpen.set(false);
    this.confirm.confirm({
      header: 'Deactivate users?', message: `Deactivate ${this.selected().size} selected user(s)? They'll be signed out immediately.`,
      acceptLabel: 'Deactivate', rejectLabel: 'Cancel', acceptButtonStyleClass: 'p-button-danger',
      accept: () => void this.runBulk('deactivate', {}),
    });
  }
  // Bulk modal (transfer department / change manager)
  readonly bulkModal = signal<{ kind: 'transfer_department' | 'change_manager' | 'enrol'; users: UserDto[] } | null>(null);
  bulkTransferDept(): void { this.actionsOpen.set(false); this.bulkModal.set({ kind: 'transfer_department', users: this.selectedRows() }); }
  bulkChangeManager(): void { this.actionsOpen.set(false); this.bulkModal.set({ kind: 'change_manager', users: this.selectedRows() }); }
  bulkEnrol(): void { this.actionsOpen.set(false); this.bulkModal.set({ kind: 'enrol', users: this.selectedRows() }); }
  private selectedRows(): UserDto[] { return this.rows().filter((u) => this.selected().has(u.id)); }
  onBulkDone(res: { succeeded: number; skipped: number; failed: number }): void {
    this.bulkModal.set(null);
    this.toast.add({ severity: 'success', summary: 'Bulk action complete', detail: `${res.succeeded} succeeded, ${res.skipped} skipped, ${res.failed} failed`, life: 4000 });
    this.clearSelection();
    void this.load(this.currentQuery());
  }

  // ---- display helpers ----
  lastLoginLabel(u: UserDto): string { return this.relative(u.lastLoginAt); }
  lastActivityLabel(u: UserDto): string { return this.relative(u.lastActivity ?? null); }
  private relative(iso: string | null): string {
    if (!iso) return 'Never';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
    return dates.formatDate(iso); // LF44
  }
  isStale(iso: string | null | undefined): boolean {
    if (!iso) return false;
    return Date.now() - new Date(iso).getTime() > 7 * 86_400_000;
  }

  deactivate(u: UserDto): void {
    this.openMenuId.set(null);
    this.confirm.confirm({
      header: 'Deactivate user?',
      message: `Deactivate ${u.name}? They'll be signed out immediately and can't log in until reactivated. Their data and enrolments are kept.`,
      acceptLabel: 'Deactivate', rejectLabel: 'Cancel', acceptButtonStyleClass: 'p-button-danger',
      accept: async () => { try { await this.api.deactivate(u.id); this.reload(); } catch { /* */ } },
    });
  }
  async reactivate(u: UserDto): Promise<void> {
    this.openMenuId.set(null);
    try { await this.api.reactivate(u.id); this.reload(); } catch { /* */ }
  }
  /**
   * Re-issue the invite token and email it. The API answers 200 whether or not
   * SMTP accepted the message, so report `emailSent` separately — silently
   * succeeding here is what makes "the invite never arrived" impossible to
   * diagnose from the UI.
   */
  async resendInvite(u: UserDto): Promise<void> {
    this.openMenuId.set(null);
    try {
      const res = await this.api.resendInvite(u.id);
      if (res.emailSent) {
        this.toast.add({
          severity: 'success',
          summary: 'Invite resent',
          detail: `A new invite link is on its way to ${u.name}.`,
          life: 4000,
        });
      } else {
        this.toast.add({
          severity: 'warn',
          summary: 'Invite re-issued, but not emailed',
          detail:
            'The new link is valid, but the email could not be sent. ' +
            'The API log names the reason — a blocked SMTP port and an ' +
            'unconfigured mail transport both land here.',
          life: 8000,
        });
      }
      this.reload();
    } catch (err) {
      this.toast.add({
        severity: 'error',
        summary: 'Could not resend the invite',
        detail: apiError(err).message,
        life: 5000,
      });
    }
  }

  /**
   * Email this user a reset link — they choose the new password themselves, so
   * the admin never handles it. Confirmed first because it lands in their inbox.
   */
  resetPassword(u: UserDto): void {
    this.openMenuId.set(null);
    this.confirm.confirm({
      header: 'Reset password?',
      message:
        `${u.name} will be emailed a link to set a new password. ` +
        'Their current password keeps working until they use it.',
      acceptLabel: 'Send reset link',
      rejectLabel: 'Cancel',
      accept: async () => {
        try {
          const res = await this.api.resetPassword(u.id);
          this.toast.add({
            severity: 'success',
            summary: 'Reset link sent',
            detail: `Sent to ${res.sentTo} — valid for ${res.expiresInMin} minutes.`,
            life: 5000,
          });
        } catch (err) {
          this.toast.add({
            severity: 'error',
            summary: 'Could not send the reset link',
            detail: apiError(err).message,
            life: 5000,
          });
        }
      },
    });
  }

  private reload(): void {
    this.page.set(this.page());
    void this.load(this.currentQuery());
  }
}
