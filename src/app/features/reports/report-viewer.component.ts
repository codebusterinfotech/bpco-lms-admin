// src/app/features/reports/report-viewer.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ReportsApiService, ReportPage, ReportType } from '../../core/api/reports.api.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

const TITLES: Record<ReportType, string> = {
  'learner-progress': 'Learner Progress',
  'department-summary': 'Department Summary',
  'overdue-at-risk': 'Overdue and At-Risk',
  'quiz-performance': 'Quiz Performance',
  'certificate-issuance': 'Certificate Issuance',
};

/**
 * Generic report viewer (M5 §4). Renders any report as a table with pagination
 * and CSV export. A compact base for the per-report screens (mockups 08–13).
 */
@Component({
  selector: 'app-report-viewer',
  imports: [KeyActivateDirective, DecimalPipe],
  templateUrl: './report-viewer.component.html',
  styleUrl: './report-viewer.component.scss',
})
export class ReportViewerComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ReportsApiService);
  private toast = inject(MessageService);

  type: ReportType = 'learner-progress';
  readonly title = signal('Report');
  readonly loading = signal(true);
  readonly page = signal<ReportPage | null>(null);
  readonly pageNum = signal(1);
  readonly view = signal<'aggregate' | 'attempts'>('aggregate');
  readonly exporting = signal(false);

  readonly columns = computed(() => {
    const rows = this.page()?.data ?? [];
    return rows.length ? Object.keys(rows[0]) : [];
  });
  readonly isQuiz = computed(() => this.type === 'quiz-performance');
  readonly totalPages = computed(() => this.page()?.pagination.total_pages ?? 1);

  async ngOnInit(): Promise<void> {
    this.type = (this.route.snapshot.paramMap.get('type') as ReportType) ?? 'learner-progress';
    this.title.set(TITLES[this.type] ?? 'Report');
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const q: Record<string, unknown> = { page: this.pageNum(), page_size: 25 };
      if (this.isQuiz()) q['view'] = this.view();
      this.page.set(await this.api.report(this.type, q));
    } catch {
      this.page.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  setView(v: 'aggregate' | 'attempts'): void { this.view.set(v); this.pageNum.set(1); void this.load(); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) { this.pageNum.set(p); void this.load(); } }
  back(): void { void this.router.navigate(['/reports']); }

  colLabel(c: string): string { return c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()); }
  cell(row: Record<string, unknown>, c: string): string {
    const v = row[c];
    if (v == null) return '—';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return String(v);
  }

  async exportCsv(): Promise<void> {
    this.exporting.set(true);
    const t = this.isQuiz() ? `quiz-performance-${this.view()}` : this.type;
    try {
      await this.api.createExport(t, this.isQuiz() ? { view: this.view() } : {});
      this.toast.add({ severity: 'success', summary: 'Export queued', detail: 'Check the Reports Hub for the download when ready.', life: 4000 });
    } catch {
      this.toast.add({ severity: 'info', summary: 'Export not available', detail: 'The CSV export pipeline ships with §5.', life: 4000 });
    } finally {
      this.exporting.set(false);
    }
  }
}
