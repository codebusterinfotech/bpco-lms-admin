// src/app/features/reports/reports-hub.component.ts
import { certificatesShown } from '../../core/tenant/certificates';
import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { ReportsApiService, ComplianceSnapshot, ExportRow, ReportType } from '../../core/api/reports.api.service';
import { AuthService } from '../../core/auth/auth.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface ReportTile { type: ReportType; title: string; desc: string; icon: string; count: number | null; countLabel: string; }

/** Reports Hub (M5 mockup 07): compliance KPIs + report catalog + recent exports. */
@Component({
  selector: 'app-reports-hub',
  imports: [KeyActivateDirective, DecimalPipe],
  templateUrl: './reports-hub.component.html',
  styleUrl: './reports-hub.component.scss',
})
export class ReportsHubComponent implements OnInit {
  private api = inject(ReportsApiService);
  private router = inject(Router);
  private auth = inject(AuthService);
  /** Compliance snapshot numbers are workspace-wide: admins and managers only, not an instructor alone (LF3). */
  get showSnapshot(): boolean { return this.auth.isAdminRole || this.auth.isManagerRole; }

  readonly snapshot = signal<ComplianceSnapshot | null>(null);
  readonly snapLoading = signal(true);
  readonly exports = signal<ExportRow[]>([]);
  readonly exportsAvailable = signal(true);

  readonly tiles = signal<ReportTile[]>([
    { type: 'learner-progress', title: 'Learner Progress', desc: 'One row per enrolment showing progress, source, and status. Filter by course, department, cohort, or progress range.', icon: 'lp', count: null, countLabel: 'rows' },
    { type: 'department-summary', title: 'Department Summary', desc: 'Aggregate metrics per department: total learners, completion %, overdue %, avg completion time.', icon: 'dp', count: null, countLabel: 'departments' },
    { type: 'overdue-at-risk', title: 'Overdue and At-Risk', desc: 'Enrolments past due, due within 7 days, or at risk of missing the deadline. Sorted by urgency.', icon: 'oa', count: null, countLabel: 'flagged' },
    { type: 'quiz-performance', title: 'Quiz Performance', desc: 'Best score per learner-quiz or all attempts. Toggle aggregate vs per-attempt on the report page.', icon: 'qp', count: null, countLabel: 'attempts' },
    { type: 'certificate-issuance', title: 'Certificate Issuance', desc: 'Every certificate issued by your workspace, with status, expiry, and re-issue history.', icon: 'ci', count: null, countLabel: 'certificates' },
  ]);

  async ngOnInit(): Promise<void> {
    // Department Summary is tenant-admin only (M5 §4 / mockup 07). Hide the tile
    // for managers/instructors so they don't hit a 403 they can't act on.
    if (!this.auth.isAdminRole) {
      this.tiles.update((ts) => ts.filter((t) => t.type !== 'department-summary'));
    }
    if (!certificatesShown()) this.tiles.update((ts) => ts.filter((t) => t.type !== 'certificate-issuance')); // SW56
    if (this.showSnapshot) await this.loadSnapshot();
    void this.loadCounts();
    void this.loadExports();
  }

  async loadSnapshot(): Promise<void> {
    this.snapLoading.set(true);
    try { this.snapshot.set(await this.api.complianceSnapshot()); }
    catch { this.snapshot.set(null); }
    finally { this.snapLoading.set(false); }
  }

  private async loadCounts(): Promise<void> {
    // Cheap total counts per report (page_size=1 → pagination.total).
    for (const t of this.tiles()) {
      try {
        const res = await this.api.report(t.type, { page_size: 1, ...(t.type === 'quiz-performance' ? { view: 'attempts' } : {}) });
        const total = res.pagination?.total ?? (res as unknown as { total?: number }).total ?? null;
        this.tiles.update((ts) => ts.map((x) => (x.type === t.type ? { ...x, count: total } : x)));
      } catch { /* leave count null */ }
    }
  }

  private async loadExports(): Promise<void> {
    try {
      const res = await this.api.listExports();
      this.exports.set(res.data ?? []);
    } catch {
      this.exportsAvailable.set(false); // §5 export pipeline not enabled yet
    }
  }

  open(type: ReportType): void { void this.router.navigate(['/reports', type]); }
  refreshSnapshot(): void { void this.loadSnapshot(); }

  async download(e: ExportRow): Promise<void> {
    try {
      await this.api.downloadFile(e.id, e.filename ?? `${e.report_type}.csv`);
    } catch { /* surfaced elsewhere */ }
  }

  relative(iso: string | null): string {
    if (!iso) return '';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const h = Math.floor(mins / 60);
    if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'Yesterday' : `${d} days ago`;
  }
  reportLabel(t: string): string {
    return t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
