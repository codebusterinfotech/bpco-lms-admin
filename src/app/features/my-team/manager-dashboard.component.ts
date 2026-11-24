// src/app/features/my-team/manager-dashboard.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MyTeamApiService, TeamDashboard, RosterRow } from '../../core/api/my-team.api.service';
import { ReportsApiService } from '../../core/api/reports.api.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface UrgentRow {
  enrolment_id: string; learner_id: string; learner_name: string; course_title: string;
  progress_percent: number; days_overdue: number | null; days_until_due: number | null;
}

/** Manager dashboard — "My Team" landing (M5 mockup 15). Scope: direct reports. */
@Component({
  imports: [KeyActivateDirective],
  selector: 'app-manager-dashboard',
  templateUrl: './manager-dashboard.component.html',
  styleUrl: './manager-dashboard.component.scss',
})
export class ManagerDashboardComponent implements OnInit {
  private api = inject(MyTeamApiService);
  private reportsApi = inject(ReportsApiService);
  private router = inject(Router);

  readonly loading = signal(true);
  readonly dash = signal<TeamDashboard | null>(null);
  readonly urgent = signal<UrgentRow[]>([]);
  readonly roster = signal<RosterRow[]>([]);

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    try {
      const [d, risk, r] = await Promise.all([
        this.api.dashboard(),
        this.reportsApi.report('overdue-at-risk', { page_size: 6, risk_type: 'any' }),
        this.api.roster({ page_size: 7, status: 'active' }),
      ]);
      this.dash.set(d);
      this.urgent.set(risk.data as unknown as UrgentRow[]);
      this.roster.set(r.data);
    } catch {
      this.dash.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  // navigation
  goRoster(): void { void this.router.navigate(['/my-team/roster']); }
  goEnrol(): void { void this.router.navigate(['/enrol/team']); }
  goOverdueReport(): void { void this.router.navigate(['/reports/overdue-at-risk']); }
  goReports(): void { void this.router.navigate(['/reports']); }
  openMember(id: string): void { void this.router.navigate(['/users', id]); }

  // display helpers
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  avatarVariant(id: string): string { const v = (id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 6; return ['', '--p2', '--p3', '--p4', '--p6', '--p7'][v]; }
  isOverdue(r: UrgentRow): boolean { return r.days_overdue != null && r.days_overdue > 0; }
  overdueLabel(r: UrgentRow): string { return `${r.days_overdue} day${r.days_overdue === 1 ? '' : 's'} overdue`; }
  dueSoonLabel(r: UrgentRow): string { const d = r.days_until_due ?? 0; return d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`; }
  atRisk(r: UrgentRow): boolean { return !this.isOverdue(r) && r.days_until_due != null && r.days_until_due <= 7 && r.progress_percent < 50; }
  progFill(p: number): string { return p >= 75 ? '' : p >= 40 ? 'snapshot-progress__fill--warn' : 'snapshot-progress__fill--danger'; }
}
