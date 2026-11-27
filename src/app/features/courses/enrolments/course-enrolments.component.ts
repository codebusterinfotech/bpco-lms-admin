// src/app/features/courses/enrolments/course-enrolments.component.ts
import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Select } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { AssignLearnersModalComponent } from './assign-learners-modal.component';
import { DueDateModalComponent } from './due-date-modal.component';
import { CancelModalComponent } from './cancel-modal.component';
import {
  EnrolmentsApiService,
  AssignSummary,
  EnrolmentListItem,
  EnrolmentAggregates,
  EnrolmentListQuery,
  EnrolmentStatus,
  EnrolmentSource,
  Pagination,
} from '../../../core/api/enrolments.api.service';
import { DepartmentsApiService } from '../../../core/api/departments.api.service';
import { apiError } from '../../../core/api/api-error';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

interface Opt { label: string; value: string | null; }
type SortBy = 'enrolled_at' | 'due_date' | 'progress_percent' | 'last_accessed_at';

/** Enrolments tab (M4, mockup 01-course-enrolments-tab). */
@Component({
  selector: 'app-course-enrolments',
  imports: [KeyActivateDirective, FormsModule, Select, SelectAutoFilterDirective, TitleCasePipe, AssignLearnersModalComponent, DueDateModalComponent, CancelModalComponent],
  templateUrl: './course-enrolments.component.html',
  styleUrl: './course-enrolments.component.scss',
})
export class CourseEnrolmentsComponent implements OnInit {
  @Input({ required: true }) courseId!: string;
  @Input() courseTitle = '';
  @Input() courseSubtitle = '';
  @Input() courseDefaultDueDays: number | null = null;
  @Input() coursePublished = true;
  /** Owner/collaborator view is read-only: no bulk bar, no assign, no row actions. */
  /** Read-only (LF3 instructor): no selection, bulk bar, due date, cancel or department filter (admin data); View details stays. */
  @Input() readOnly = false;
  /** Emits the total enrolment count so the shell tab badge can show it. */
  @Output() totalChange = new EventEmitter<number>();

  readonly showAssign = signal(false);
  /** Called by the shell header "Assign learners" button. */
  openAssign(): void { this.showAssign.set(true); }
  onAssigned(summary: AssignSummary): void {
    this.toast.add({
      severity: 'success',
      summary: 'Learners assigned',
      detail: `${summary.created} created, ${summary.updated_due_date} updated, ${summary.skipped_duplicate + (summary.skipped_ended ?? 0) + summary.skipped_deactivated_user} skipped`,
      life: 4000,
    });
    void this.load();
  }

  private api = inject(EnrolmentsApiService);
  private deptApi = inject(DepartmentsApiService);
  private toast = inject(MessageService);
  private router = inject(Router);

  readonly loading = signal(true);
  readonly rows = signal<EnrolmentListItem[]>([]);
  readonly aggregates = signal<EnrolmentAggregates | null>(null);
  readonly pagination = signal<Pagination>({ page: 1, page_size: 25, total: 0, total_pages: 0 });

  // Filters (bound to the toolbar)
  search = '';
  statusFilter: EnrolmentStatus | null = null;
  sourceFilter: EnrolmentSource | null = null;
  departmentFilter: string | null = null;
  overdueOnly = false;
  sortBy = signal<SortBy>('enrolled_at');
  sortDir = signal<'asc' | 'desc'>('desc');

  readonly statusOptions: Opt[] = [
    { label: 'All statuses', value: null },
    { label: 'Active', value: 'active' },
    { label: 'Completed', value: 'completed' },
    { label: 'Expired', value: 'expired' },
    { label: 'Cancelled', value: 'cancelled' },
  ];
  readonly sourceOptions: Opt[] = [
    { label: 'All sources', value: null },
    { label: 'Individual', value: 'individual' },
    { label: 'Cohort', value: 'cohort' },
    { label: 'Department', value: 'department' },
    { label: 'Auto renew', value: 'auto_renew' },
  ];
  readonly departmentOptions = signal<Opt[]>([{ label: 'All departments', value: null }]);

  // Selection + row menu
  readonly selected = signal<Set<string>>(new Set());
  readonly openMenu = signal<string | null>(null);

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly hasActiveFilters = computed(
    () => !!this.search || !!this.statusFilter || !!this.sourceFilter || !!this.departmentFilter || this.overdueOnly,
  );
  readonly allVisibleSelected = computed(() => {
    const r = this.rows();
    return r.length > 0 && r.every((x) => this.selected().has(x.id));
  });
  readonly partialSelected = computed(() => {
    const sel = this.selected();
    return sel.size > 0 && !this.allVisibleSelected();
  });

  async ngOnInit(): Promise<void> {
    await this.load();
    if (!this.readOnly) try {
      const depts = await this.deptApi.list();
      this.departmentOptions.set([
        { label: 'All departments', value: null },
        ...depts.items.map((d) => ({ label: d.name, value: d.id })),
      ]);
    } catch { /* non-fatal */ }
  }

  private query(): EnrolmentListQuery {
    return {
      search: this.search || undefined,
      status: this.statusFilter ? [this.statusFilter] : undefined,
      source_type: this.sourceFilter ? [this.sourceFilter] : undefined,
      department_id: this.departmentFilter || undefined,
      is_overdue: this.overdueOnly ? true : undefined,
      sort_by: this.sortBy(),
      sort_dir: this.sortDir(),
      page: this.pagination().page,
      page_size: this.pagination().page_size,
    };
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.listForCourse(this.courseId, this.query());
      this.rows.set(res.data);
      this.aggregates.set(res.aggregates);
      this.pagination.set(res.pagination);
      this.totalChange.emit(res.aggregates?.total ?? res.pagination.total);
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Could not load enrolments', detail: apiError(err).message, life: 4000 });
    } finally {
      this.loading.set(false);
    }
  }

  private reloadFirstPage(): void {
    this.pagination.update((p) => ({ ...p, page: 1 }));
    void this.load();
  }

  onSearchInput(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.reloadFirstPage(), 300);
  }
  onFilterChange(): void { this.reloadFirstPage(); }

  resetFilters(): void {
    this.search = '';
    this.statusFilter = null;
    this.sourceFilter = null;
    this.departmentFilter = null;
    this.overdueOnly = false;
    this.reloadFirstPage();
  }

  toggleSort(col: SortBy): void {
    if (this.sortBy() === col) this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    else { this.sortBy.set(col); this.sortDir.set('desc'); }
    void this.load();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.pagination().total_pages) return;
    this.pagination.update((p) => ({ ...p, page }));
    void this.load();
  }
  get pages(): number[] {
    const total = this.pagination().total_pages;
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  // ---- selection ------------------------------------------------------------

  isSelected(id: string): boolean { return this.selected().has(id); }
  toggleRow(id: string): void {
    const next = new Set(this.selected());
    next.has(id) ? next.delete(id) : next.add(id);
    this.selected.set(next);
  }
  toggleAllVisible(): void {
    const next = new Set(this.selected());
    if (this.allVisibleSelected()) this.rows().forEach((r) => next.delete(r.id));
    else this.rows().forEach((r) => next.add(r.id));
    this.selected.set(next);
  }
  clearSelection(): void { this.selected.set(new Set()); }

  // ---- row menu -------------------------------------------------------------

  toggleMenu(id: string, ev: Event): void {
    ev.stopPropagation();
    this.openMenu.set(this.openMenu() === id ? null : id);
  }
  closeMenu(): void { this.openMenu.set(null); }

  viewDetail(row: EnrolmentListItem): void {
    this.closeMenu();
    void this.router.navigate(['/courses', this.courseId, 'enrolments', row.id]);
  }

  // ---- modals ---------------------------------------------------------------

  readonly dueModal = signal<{ single: EnrolmentListItem | null; rows: EnrolmentListItem[] } | null>(null);
  readonly cancelModal = signal<{ single: EnrolmentListItem | null; rows: EnrolmentListItem[] } | null>(null);

  private selectedRows(): EnrolmentListItem[] {
    return this.rows().filter((r) => this.selected().has(r.id));
  }

  changeDueDateRow(row: EnrolmentListItem): void {
    this.closeMenu();
    this.dueModal.set({ single: row, rows: [] });
  }
  changeDueDateSelected(): void {
    this.dueModal.set({ single: null, rows: this.selectedRows() });
  }
  onDueUpdated(): void {
    this.dueModal.set(null);
    this.toast.add({ severity: 'success', summary: 'Due date updated', life: 3000 });
    void this.load();
  }

  cancelRow(row: EnrolmentListItem): void {
    this.closeMenu();
    if (row.status !== 'active') {
      this.toast.add({ severity: 'warn', summary: 'Not active', detail: 'Only active enrolments can be cancelled.', life: 3500 });
      return;
    }
    this.cancelModal.set({ single: row, rows: [] });
  }
  cancelSelected(): void {
    this.cancelModal.set({ single: null, rows: this.selectedRows() });
  }
  onCancelled(count: number): void {
    this.cancelModal.set(null);
    this.toast.add({ severity: 'success', summary: `${count} enrolment${count === 1 ? '' : 's'} cancelled`, life: 3000 });
    this.clearSelection();
    void this.load();
  }

  // ---- display helpers ------------------------------------------------------

  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }
  avatarClass(i: number): string {
    const n = (((i % 6) + 6) % 6) + 1;
    return n === 1 ? 'avatar-sm' : `avatar-sm avatar-sm--p${n}`;
  }
  progressClass(row: EnrolmentListItem): string {
    if (row.progress_percent >= 100) return 'prog-bar__fill--done';
    if (row.progress_percent < 25) return 'prog-bar__fill--early';
    return '';
  }
  completedPct(): number {
    const a = this.aggregates();
    if (!a || !a.total) return 0;
    return Math.round((a.by_status.completed / a.total) * 1000) / 10;
  }
  overduePct(): number {
    const a = this.aggregates();
    if (!a || !a.total) return 0;
    return Math.round((a.overdue_count / a.total) * 1000) / 10;
  }

  /** Absolute date, e.g. 12 Jul 2026. */
  fmtDate(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /** Relative-to-due helper: {text, cls} where cls flags overdue / soon. */
  dueRelative(row: EnrolmentListItem): { text: string; cls: string } {
    if (!row.due_date) return { text: '', cls: '' };
    const due = new Date(row.due_date).getTime();
    const days = Math.round((due - Date.now()) / 86_400_000);
    if (row.status === 'completed' && row.completed_at) return { text: `Met on ${this.fmtDate(row.completed_at)}`, cls: '' };
    if (days < 0) return { text: `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`, cls: 'due-rel--overdue' };
    if (days === 0) return { text: 'due today', cls: 'due-rel--soon' };
    if (days <= 14) return { text: `in ${days} day${days === 1 ? '' : 's'}`, cls: 'due-rel--soon' };
    return { text: `in ${days} days`, cls: '' };
  }

  /** Relative-past label for enrolled / last-accessed columns. */
  relativePast(iso: string | null): string {
    if (!iso) return '—';
    const then = new Date(iso).getTime();
    if (isNaN(then)) return '—';
    const s = Math.max(1, Math.floor((Date.now() - then) / 1000));
    if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
    const h = Math.floor(s / 3600);
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    if (d === 1) return 'Yesterday';
    if (d < 7) return `${d} days ago`;
    const w = Math.floor(d / 7);
    if (w < 5) return `${w} week${w === 1 ? '' : 's'} ago`;
    const mo = Math.floor(d / 30);
    if (mo < 12) return `${mo} month${mo === 1 ? '' : 's'} ago`;
    return this.fmtDate(iso);
  }

  sourceLabel(row: EnrolmentListItem): string {
    if (row.source) return row.source.name;
    switch (row.source_type) {
      case 'individual': return 'Individual';
      case 'auto_renew': return 'Auto renew';
      case 'self': return 'Self';
      case 'manager': return 'Manager';
      default: return row.source_type;
    }
  }
  sourceClass(row: EnrolmentListItem): string {
    switch (row.source_type) {
      case 'cohort': return 'src--cohort';
      case 'department': return 'src--department';
      case 'auto_renew': return 'src--autorenew';
      default: return 'src--individual';
    }
  }
}
