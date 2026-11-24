// src/app/features/reports/overdue-at-risk-report.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { ReportsApiService } from '../../core/api/reports.api.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { CoursesApiService } from '../../core/api/courses.api.service';
import { MyTeamApiService } from '../../core/api/my-team.api.service';
import { reportCourses } from './report-filters';
import { AuthService } from '../../core/auth/auth.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { ExportToastService } from '../../core/export/export-toast.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Row {
  enrolment_id: string; learner_id: string; learner_name: string; learner_email: string | null;
  designation: string | null; department_name: string | null; manager_name: string | null;
  course_title: string; enrolled_date: string | null; due_date: string | null;
  days_overdue: number | null; days_until_due: number | null; progress_percent: number;
  last_activity: string | null;
}
interface RiskCounts { any: number; overdue: number; due_soon: number; at_risk: number; }
interface Opt { label: string; value: string; }
type Risk = 'any' | 'overdue' | 'due_soon' | 'at_risk';

/** Overdue and At-Risk report (M5 mockup 11). */
@Component({
  selector: 'app-overdue-at-risk-report',
  imports: [KeyActivateDirective, FormsModule, Select, SelectAutoFilterDirective],
  templateUrl: './overdue-at-risk-report.component.html',
  styleUrl: './overdue-at-risk-report.component.scss',
})
export class OverdueAtRiskReportComponent implements OnInit {
  private api = inject(ReportsApiService);
  private deptApi = inject(DepartmentsApiService);
  private coursesApi = inject(CoursesApiService);
  private myTeamApi = inject(MyTeamApiService);
  private auth = inject(AuthService);
  /** Report filters show only the lists this user may read (LF1, LF3): departments for admins and managers, the rest for admins. */
  get showDepts(): boolean { return this.auth.canListDepartments; }
  get showAdminLists(): boolean { return this.auth.isAdminRole; }

  private usersApi = inject(UsersApiService);
  private exportToast = inject(ExportToastService);
  private router = inject(Router);

  readonly loading = signal(true);
  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 50;
  readonly exporting = signal(false);
  readonly counts = signal<RiskCounts>({ any: 0, overdue: 0, due_soon: 0, at_risk: 0 });
  readonly managerScope = signal(false);

  readonly risk = signal<Risk>('any');
  readonly dept = signal<string>('all');
  readonly course = signal<string>('all');
  readonly manager = signal<string>('all');

  readonly deptOptions = signal<Opt[]>([{ label: 'All departments', value: 'all' }]);
  readonly courseOptions = signal<Opt[]>([{ label: 'All courses', value: 'all' }]);
  readonly managerOptions = signal<Opt[]>([{ label: 'All managers', value: 'all' }]);

  readonly risks: { key: Risk; label: string }[] = [
    { key: 'any', label: 'Any' }, { key: 'overdue', label: 'Overdue' },
    { key: 'due_soon', label: 'Due soon' }, { key: 'at_risk', label: 'At risk' },
  ];

  readonly totalPages = () => Math.max(1, Math.ceil(this.total() / this.pageSize));
  readonly rangeStart = () => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  readonly rangeEnd = () => Math.min(this.page() * this.pageSize, this.total());
  readonly hasFilters = () => this.dept() !== 'all' || this.course() !== 'all' || this.manager() !== 'all';

  async ngOnInit(): Promise<void> {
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
      const mg = await this.usersApi.list({ role: 'manager', pageSize: 100 } as never);
      this.managerOptions.set([{ label: 'All managers', value: 'all' }, ...mg.items.map((x) => ({ label: x.name, value: x.id }))]);
    } catch { /* */ }
  }

  private query(): Record<string, unknown> {
    const q: Record<string, unknown> = { page: this.page(), page_size: this.pageSize };
    if (this.risk() !== 'any') q['risk_type'] = this.risk();
    if (this.dept() !== 'all') q['department_id'] = this.dept();
    if (this.course() !== 'all') q['course_id'] = this.course();
    if (this.manager() !== 'all') q['manager_id'] = this.manager();
    return q;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.report('overdue-at-risk', this.query());
      this.rows.set(res.data as unknown as Row[]);
      this.total.set(res.pagination.total);
      const rc = (res as unknown as { risk_counts?: RiskCounts }).risk_counts;
      if (rc) this.counts.set(rc);
      this.managerScope.set((res as unknown as { scope?: string }).scope === 'manager_team');
    } catch {
      this.rows.set([]); this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
  private reload(): void { this.page.set(1); void this.load(); }

  setRisk(r: Risk): void { this.risk.set(r); this.reload(); }
  setDept(v: string): void { this.dept.set(v); this.reload(); }
  setCourse(v: string): void { this.course.set(v); this.reload(); }
  setManager(v: string): void { this.manager.set(v); this.reload(); }
  reset(): void { this.dept.set('all'); this.course.set('all'); this.manager.set('all'); this.reload(); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) { this.page.set(p); void this.load(); } }
  back(): void { void this.router.navigate(['/reports']); }

  async exportCsv(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.exportToast.run('overdue-at-risk', this.query());
    } finally { this.exporting.set(false); }
  }

  countFor(k: Risk): number { return this.counts()[k]; }

  // display helpers
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  avatarVariant(id: string): string { const v = (id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 6; return ['', '--p2', '--p3', '--p4', '--p6', '--p7'][v]; }
  courseAbbr(t: string): string { return t.split(' ').filter((w) => /[A-Za-z]/.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  courseThumbVariant(t: string): string { const v = this.courseAbbr(t).charCodeAt(0) % 4; return ['--dp', '--ws', '--ah', '--fw'][v]; }
  fmtDate(iso: string | null): string { if (!iso) return '—'; const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  isOverdue(r: Row): boolean { return r.days_overdue != null && r.days_overdue > 0; }
  overdueLabel(r: Row): string { return `${r.days_overdue} day${r.days_overdue === 1 ? '' : 's'} overdue`; }
  dueSoonLabel(r: Row): string { const d = r.days_until_due ?? 0; return d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`; }
  atRisk(r: Row): boolean { return !this.isOverdue(r) && r.days_until_due != null && r.days_until_due <= 7 && r.progress_percent < 50; }
  progClass(r: Row): string { return r.progress_percent < 40 ? 'progress__fill--danger' : r.progress_percent < 70 ? 'progress__fill--warn' : ''; }
}
