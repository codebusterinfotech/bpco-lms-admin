// src/app/features/reports/learner-progress-report.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { ReportsApiService } from '../../core/api/reports.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { CoursesApiService } from '../../core/api/courses.api.service';
import { MyTeamApiService } from '../../core/api/my-team.api.service';
import { reportCourses } from './report-filters';
import { AuthService } from '../../core/auth/auth.service';
import { CohortsApiService } from '../../core/api/cohorts.api.service';
import { ExportToastService } from '../../core/export/export-toast.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Row {
  enrolment_id: string; learner_name: string; designation: string | null;
  department_name: string | null; course_title: string; enrolment_source: string;
  enrolled_date: string | null; due_date: string | null; progress_percent: number;
  status: string; is_overdue: boolean; last_activity: string | null; time_spent_seconds: number;
}
interface Opt { label: string; value: string; }

/** Learner Progress report (M5 mockup 08/09). */
@Component({
  selector: 'app-learner-progress-report',
  imports: [KeyActivateDirective, DecimalPipe, FormsModule, Select, SelectAutoFilterDirective],
  templateUrl: './learner-progress-report.component.html',
  styleUrl: './learner-progress-report.component.scss',
})
export class LearnerProgressReportComponent implements OnInit {
  private api = inject(ReportsApiService);
  private deptApi = inject(DepartmentsApiService);
  private coursesApi = inject(CoursesApiService);
  private myTeamApi = inject(MyTeamApiService);
  private auth = inject(AuthService);
  /** Report filters show only the lists this user may read (LF1, LF3): departments for admins and managers, the rest for admins. */
  get showDepts(): boolean { return this.auth.canListDepartments; }
  get showAdminLists(): boolean { return this.auth.isAdminRole; }

  private cohortsApi = inject(CohortsApiService);
  private exportToast = inject(ExportToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly loading = signal(true);
  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 50;
  readonly exporting = signal(false);

  // filters
  readonly range = signal<'7' | '30' | '90' | 'all'>('30');
  readonly dept = signal<string>('all');
  readonly course = signal<string>('all');
  readonly status = signal<string>('any');
  readonly advancedOpen = signal(false);
  readonly progressMin = signal<number | null>(null);
  readonly progressMax = signal<number | null>(null);
  readonly sourceType = signal<string>('any');
  readonly cohort = signal<string>('all');

  /** Count of active advanced filters (badge on the toggle). */
  readonly advancedCount = () =>
    (this.sourceType() !== 'any' ? 1 : 0) + (this.cohort() !== 'all' ? 1 : 0) + (this.progressMin() != null || this.progressMax() != null ? 1 : 0);
  readonly hasFilters = () =>
    this.range() !== '30' || this.dept() !== 'all' || this.course() !== 'all' || this.status() !== 'any' || this.advancedCount() > 0;

  readonly rangeOptions: Opt[] = [
    { label: 'Last 7 days', value: '7' }, { label: 'Last 30 days', value: '30' },
    { label: 'Last 90 days', value: '90' }, { label: 'All time', value: 'all' },
  ];
  readonly statusOptions: Opt[] = [
    { label: 'Any status', value: 'any' }, { label: 'Active', value: 'active' }, { label: 'Completed', value: 'completed' },
    { label: 'Overdue', value: 'overdue' }, { label: 'Expired', value: 'expired' }, { label: 'Cancelled', value: 'cancelled' },
  ];
  readonly sourceOptions: Opt[] = [
    { label: 'Any source', value: 'any' }, { label: 'Individual', value: 'individual' }, { label: 'Department', value: 'department' },
    { label: 'Cohort', value: 'cohort' }, { label: 'Manager', value: 'manager' }, { label: 'Self', value: 'self' }, { label: 'Auto renew', value: 'auto_renew' },
    { label: 'By designation', value: 'audience' }, // SW61
  ];
  readonly deptOptions = signal<Opt[]>([{ label: 'All departments', value: 'all' }]);
  readonly courseOptions = signal<Opt[]>([{ label: 'All courses', value: 'all' }]);
  readonly cohortOptions = signal<Opt[]>([{ label: 'All cohorts', value: 'all' }]);

  readonly totalPages = () => Math.max(1, Math.ceil(this.total() / this.pageSize));
  readonly rangeStart = () => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  readonly rangeEnd = () => Math.min(this.page() * this.pageSize, this.total());

  async ngOnInit(): Promise<void> {
    const courseId = this.route.snapshot.queryParamMap.get('course_id');
    if (courseId) this.course.set(courseId);
    // LF49: a department bar on the dashboard opens this report for that department.
    const deptId = this.route.snapshot.queryParamMap.get('department_id');
    if (deptId) this.dept.set(deptId);
    await this.load();
    if (this.auth.canListDepartments) try {
      const d = await this.deptApi.list();
      this.deptOptions.set([{ label: 'All departments', value: 'all' }, ...d.items.map((x) => ({ label: x.name, value: x.id }))]);
    } catch { /* */ }
    try {
      const items = await reportCourses(this.auth, this.coursesApi, this.myTeamApi);
      this.courseOptions.set([{ label: 'All courses', value: 'all' }, ...items.map((x) => ({ label: x.title, value: x.id }))]);
    } catch { /* */ }
    if (this.auth.isAdminRole) try {
      const co = await this.cohortsApi.listAll(); // OP162: not only the first 100
      this.cohortOptions.set([{ label: 'All cohorts', value: 'all' }, ...co.map((x) => ({ label: x.name, value: x.id }))]);
    } catch { /* */ }
  }

  private query(): Record<string, unknown> {
    const q: Record<string, unknown> = { page: this.page(), page_size: this.pageSize };
    if (this.range() !== 'all') {
      const from = new Date(Date.now() - Number(this.range()) * 86_400_000);
      q['date_from'] = from.toISOString().slice(0, 10);
      q['date_to'] = new Date().toISOString().slice(0, 10);
    }
    if (this.dept() !== 'all') q['department_id'] = this.dept();
    if (this.course() !== 'all') q['course_id'] = this.course();
    if (this.cohort() !== 'all') q['cohort_id'] = this.cohort();
    if (this.status() !== 'any') q['status'] = this.status();
    if (this.sourceType() !== 'any') q['source_type'] = this.sourceType();
    if (this.progressMin() != null) q['progress_min'] = this.progressMin();
    if (this.progressMax() != null) q['progress_max'] = this.progressMax();
    return q;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.report('learner-progress', this.query());
      this.rows.set(res.data as unknown as Row[]);
      this.total.set(res.pagination.total);
    } catch {
      this.rows.set([]); this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
  private reload(): void { this.page.set(1); void this.load(); }

  setRange(v: string): void { this.range.set(v as '7' | '30' | '90' | 'all'); this.reload(); }
  setDept(v: string): void { this.dept.set(v); this.reload(); }
  setCourse(v: string): void { this.course.set(v); this.reload(); }
  setStatus(v: string): void { this.status.set(v); this.reload(); }
  setSource(v: string): void { this.sourceType.set(v); this.reload(); }
  setCohort(v: string): void { this.cohort.set(v); this.reload(); }
  onProgress(): void { this.reload(); }
  toggleAdvanced(): void { this.advancedOpen.update((v) => !v); }
  reset(): void {
    this.range.set('30'); this.dept.set('all'); this.course.set('all'); this.status.set('any');
    this.sourceType.set('any'); this.cohort.set('all'); this.progressMin.set(null); this.progressMax.set(null); this.reload();
  }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) { this.page.set(p); void this.load(); } }
  back(): void { void this.router.navigate(['/reports']); }

  async exportCsv(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.exportToast.run('learner-progress', this.query());
    } finally { this.exporting.set(false); }
  }

  // display helpers
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  courseAbbr(t: string): string { return t.split(' ').filter((w) => /[A-Za-z]/.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  fmtDate(iso: string | null): string { if (!iso) return '—'; const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  fmtTime(s: number): string { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; }
  relative(iso: string | null): string {
    if (!iso) return '—';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 60) return `${Math.max(1, mins)}m ago`;
    const h = Math.floor(mins / 60); if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24); return d === 1 ? 'Yesterday' : `${d} days ago`;
  }
  srcClass(t: string): string { if (t === 'audience') return 'src-badge--department'; return `src-badge--${t === 'auto_renew' ? 'autorenew' : t}`; }
  srcLabel(t: string): string { if (t === 'audience') return 'By designation'; return t === 'auto_renew' ? 'Auto renew' : t.charAt(0).toUpperCase() + t.slice(1); }
  estatus(r: Row): string { return r.is_overdue && r.status === 'active' ? 'overdue' : r.status; }
  estatusLabel(r: Row): string { const s = this.estatus(r); return s.charAt(0).toUpperCase() + s.slice(1); }
  progClass(r: Row): string { return r.is_overdue ? 'progress__fill--danger' : (r.progress_percent >= 100 ? 'progress__fill--done' : ''); }
}
