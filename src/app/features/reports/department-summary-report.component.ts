// src/app/features/reports/department-summary-report.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { ReportsApiService } from '../../core/api/reports.api.service';
import { CoursesApiService } from '../../core/api/courses.api.service';
import { ExportToastService } from '../../core/export/export-toast.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface Row {
  department_id: string; department_name: string; total_learners: number;
  active_enrolments: number; completed_count: number; completed_percent: number;
  overdue_count: number; overdue_percent: number; avg_completion_days: number | null;
}
interface Opt { label: string; value: string; }

/** Department Summary report (M5 mockup 10). Tenant-admin only. */
@Component({
  selector: 'app-department-summary-report',
  imports: [KeyActivateDirective, DecimalPipe, FormsModule, Select, SelectAutoFilterDirective],
  templateUrl: './department-summary-report.component.html',
  styleUrl: './department-summary-report.component.scss',
})
export class DepartmentSummaryReportComponent implements OnInit {
  private api = inject(ReportsApiService);
  private coursesApi = inject(CoursesApiService);
  private exportToast = inject(ExportToastService);
  private router = inject(Router);

  readonly loading = signal(true);
  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly forbidden = signal(false);
  readonly exporting = signal(false);

  readonly course = signal<string>('all');
  readonly includeZero = signal(false);
  readonly courseOptions = signal<Opt[]>([{ label: 'All courses', value: 'all' }]);

  async ngOnInit(): Promise<void> {
    await this.load();
    try {
      const c = await this.coursesApi.list({ limit: 100 } as never);
      const items = (c as { items?: { id: string; title: string }[] }).items ?? [];
      this.courseOptions.set([{ label: 'All courses', value: 'all' }, ...items.map((x) => ({ label: x.title, value: x.id }))]);
    } catch { /* */ }
  }

  private query(): Record<string, unknown> {
    const q: Record<string, unknown> = { page: 1, page_size: 100 };
    if (this.course() !== 'all') q['course_id'] = this.course();
    if (this.includeZero()) q['include_departments_with_zero_enrolments'] = true;
    return q;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.forbidden.set(false);
    try {
      const res = await this.api.report('department-summary', this.query());
      this.rows.set(res.data as unknown as Row[]);
      this.total.set(res.pagination.total);
    } catch (e) {
      const err = e as { status?: number };
      if (err?.status === 403) this.forbidden.set(true);
      this.rows.set([]); this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }

  setCourse(v: string): void { this.course.set(v); void this.load(); }
  toggleZero(): void { this.includeZero.update((v) => !v); void this.load(); }
  reset(): void { this.course.set('all'); this.includeZero.set(false); void this.load(); }
  back(): void { void this.router.navigate(['/reports']); }

  async exportCsv(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.exportToast.run('department-summary', this.query());
    } finally { this.exporting.set(false); }
  }

  // display helpers
  abbr(name: string): string { return name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '—'; }
  atRisk(r: Row): boolean { return r.overdue_percent > 25; }
  completedClass(p: number): string { return p >= 60 ? 'pct-cell--ok' : p >= 40 ? 'pct-cell--warn' : 'pct-cell--danger'; }
  overdueClass(p: number): string { return p > 25 ? 'pct-cell--danger' : p >= 5 ? 'pct-cell--warn' : 'pct-cell--ok'; }
  fillClass(kind: 'completed' | 'overdue', p: number): string {
    if (kind === 'completed') return p >= 60 ? '' : p >= 40 ? 'mini-bar__fill--warn' : 'mini-bar__fill--danger';
    return p > 25 ? 'mini-bar__fill--danger' : p >= 5 ? 'mini-bar__fill--warn' : '';
  }
}
