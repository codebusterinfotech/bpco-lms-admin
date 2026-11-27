// src/app/features/courses/analytics/course-analytics.component.ts
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { EnrolmentsApiService, EnrolmentAggregates, EnrolmentListItem } from '../../../core/api/enrolments.api.service';
import {
  CompletionMix,
  ProgressAnalytics,
  ProgressPoint,
  ProgressRange,
  QuizAnalyticsApiService,
  QuizAnalyticsRow,
  QuizAttemptRow,
} from '../../../core/api/quiz-analytics.api.service';
import { apiError } from '../../../core/api/api-error';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { AttemptDetailModalComponent } from '../enrolments/attempt-detail-modal.component';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

type Range = ProgressRange;

/** One slice of the completion mix bar (LF16). */
interface MixSlice { key: keyof CompletionMix; label: string; count: number; pct: number }

/** Course analytics tab (06) + per-quiz attempts drilldown (08). */
@Component({
  selector: 'app-course-analytics',
  imports: [KeyActivateDirective, AttemptDetailModalComponent, HelpTipComponent, PluralPipe],
  templateUrl: './course-analytics.component.html',
  styleUrl: './course-analytics.component.scss',
})
export class CourseAnalyticsComponent implements OnInit {
  @Input({ required: true }) courseId!: string;

  private enrolApi = inject(EnrolmentsApiService);
  private quizApi = inject(QuizAnalyticsApiService);
  private toast = inject(MessageService);
  private router = inject(Router);

  readonly loading = signal(true);
  readonly aggregates = signal<EnrolmentAggregates | null>(null);
  readonly quizzes = signal<QuizAnalyticsRow[]>([]);
  readonly overdue = signal<EnrolmentListItem[]>([]);
  readonly range = signal<Range>('30');

  // drilldown (08)
  readonly drill = signal<QuizAnalyticsRow | null>(null);
  readonly attemptsLoading = signal(false);
  readonly attempts = signal<QuizAttemptRow[]>([]);
  readonly attemptId = signal<string | null>(null);

  readonly ranges: { label: string; value: Range }[] = [
    { label: '7 days', value: '7' }, { label: '30 days', value: '30' },
    { label: '90 days', value: '90' }, { label: 'All time', value: 'all' },
  ];

  // LF16: real trend for the chosen range + completion mix + the time the numbers were loaded
  readonly progress = signal<ProgressAnalytics | null>(null);
  readonly progressLoading = signal(true);
  readonly progressError = signal(false);
  readonly updatedAt = signal<Date | null>(null);
  readonly refreshing = signal(false);

  readonly trendHelp =
    'How many learners were enrolled in this course, and how many completed it, in the chosen period. ' +
    '7 and 30 days show one bar pair per day, 90 days one per week, All time one per month. Times are in India time.';
  readonly mixHelp =
    'Where every enrolment in this course stands today, each counted once. Overdue means active and past its due date. ' +
    'Ended means the enrolment expired or was cancelled.';

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadOverview(), this.loadProgress()]);
  }

  /** Reloads every number on the tab. */
  async refresh(): Promise<void> {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    try {
      await Promise.all([this.loadOverview(), this.loadProgress()]);
    } finally {
      this.refreshing.set(false);
    }
  }

  /** A new range reloads only the trend; the cards above are totals for today. */
  async setRange(r: Range): Promise<void> {
    if (this.range() === r && !this.progressError()) return;
    this.range.set(r);
    await this.loadProgress();
  }

  private async loadProgress(): Promise<void> {
    const asked = this.range();
    this.progressLoading.set(true);
    this.progressError.set(false);
    try {
      const res = await this.quizApi.progressAnalytics(this.courseId, asked);
      if (asked !== this.range()) return; // a newer range click won
      this.progress.set(res);
      this.updatedAt.set(new Date(res.generated_at));
    } catch {
      if (asked === this.range()) this.progressError.set(true);
    } finally {
      if (asked === this.range()) this.progressLoading.set(false);
    }
  }

  trendMax(): number {
    return Math.max(1, ...(this.progress()?.trend ?? []).map((p) => Math.max(p.enrolled, p.completed)));
  }
  trendTotal(k: 'enrolled' | 'completed'): number {
    return (this.progress()?.trend ?? []).reduce((s, p) => s + p[k], 0);
  }
  barPct(v: number): number {
    return v ? Math.max(4, Math.round((v / this.trendMax()) * 100)) : 0;
  }
  bucketLabel(p: ProgressPoint): string {
    const d = new Date(`${p.bucket_start}T00:00:00`);
    if (this.progress()?.granularity === 'month') return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  bucketTitle(p: ProgressPoint): string {
    const g = this.progress()?.granularity;
    const when = g === 'week' ? `Week of ${this.bucketLabel(p)}` : this.bucketLabel(p);
    return `${when}: ${p.enrolled} enrolled, ${p.completed} completed`;
  }
  /** Axis labels: first, middle and last point only, so they never overlap. */
  showAxisLabel(i: number, n: number): boolean {
    return i === 0 || i === n - 1 || (n > 2 && i === Math.floor((n - 1) / 2));
  }

  mixTotal(): number {
    const m = this.progress()?.mix;
    return m ? m.completed + m.in_progress + m.not_started + m.overdue + m.ended : 0;
  }
  mixSlices(): MixSlice[] {
    const m = this.progress()?.mix;
    if (!m) return [];
    const total = this.mixTotal();
    const rows: { key: keyof CompletionMix; label: string }[] = [
      { key: 'completed', label: 'Completed' },
      { key: 'in_progress', label: 'In progress' },
      { key: 'not_started', label: 'Not started' },
      { key: 'overdue', label: 'Overdue' },
      { key: 'ended', label: 'Expired or cancelled' },
    ];
    return rows
      .filter((r) => r.key !== 'ended' || m.ended > 0)
      .map((r) => ({ ...r, count: m[r.key], pct: total ? Math.round((m[r.key] / total) * 1000) / 10 : 0 }));
  }
  updatedLabel(): string {
    const d = this.updatedAt();
    return d ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';
  }

  private async loadOverview(): Promise<void> {
    this.loading.set(true);
    try {
      const [list, qa] = await Promise.all([
        this.enrolApi.listForCourse(this.courseId, { page_size: 1 }),
        this.quizApi.courseAnalytics(this.courseId),
      ]);
      this.aggregates.set(list.aggregates);
      this.quizzes.set(qa.data);
      try {
        const od = await this.enrolApi.listForCourse(this.courseId, { is_overdue: true, sort_by: 'due_date', sort_dir: 'asc', page_size: 5 });
        this.overdue.set(od.data);
      } catch { /* non-fatal */ }
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Could not load analytics', detail: apiError(err).message, life: 4000 });
    } finally {
      this.loading.set(false);
    }
  }

  completedPct(): number {
    const a = this.aggregates();
    return a && a.total ? Math.round((a.by_status.completed / a.total) * 1000) / 10 : 0;
  }
  overduePct(): number {
    const a = this.aggregates();
    return a && a.total ? Math.round((a.overdue_count / a.total) * 1000) / 10 : 0;
  }
  passRateClass(v: number | null): string {
    if (v == null) return '';
    return v >= 75 ? 'rate--green' : v >= 50 ? 'rate--amber' : 'rate--red';
  }

  async openDrill(q: QuizAnalyticsRow): Promise<void> {
    this.drill.set(q);
    this.attemptsLoading.set(true);
    this.attempts.set([]);
    try {
      const res = await this.quizApi.quizAttempts(q.quiz_id, { page_size: 100 });
      this.attempts.set(res.data);
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Could not load attempts', detail: apiError(err).message, life: 4000 });
    } finally {
      this.attemptsLoading.set(false);
    }
  }
  closeDrill(): void { this.drill.set(null); this.attempts.set([]); }

  passedCount(): number { return this.attempts().filter((a) => a.passed).length; }
  avgScore(): number {
    const a = this.attempts().filter((x) => x.score_percent != null);
    if (!a.length) return 0;
    return Math.round((a.reduce((s, x) => s + (x.score_percent ?? 0), 0) / a.length) * 10) / 10;
  }
  drillPassRate(): number {
    const a = this.attempts();
    return a.length ? Math.round((this.passedCount() / a.length) * 1000) / 10 : 0;
  }
  avgTimeSpent(): string {
    const a = this.attempts().filter((x) => x.time_spent_seconds != null);
    if (!a.length) return '—';
    return this.fmtTime(Math.round(a.reduce((s, x) => s + (x.time_spent_seconds ?? 0), 0) / a.length));
  }
  passRateColorHex(v: number | null): string {
    if (v == null) return '#94A3B8';
    return v >= 75 ? '#047857' : v >= 50 ? '#B45309' : '#B91C1C';
  }
  attemptResult(a: QuizAttemptRow): 'pass' | 'fail' | 'timeout' {
    if (a.status === 'timed_out') return 'timeout';
    return a.passed ? 'pass' : 'fail';
  }
  /** KPIs from aggregates. */
  completionRate(): number {
    const a = this.aggregates();
    return a && a.total ? Math.round((a.by_status.completed / a.total) * 1000) / 10 : 0;
  }
  overdueRate(): number {
    const a = this.aggregates();
    return a && a.total ? Math.round((a.overdue_count / a.total) * 1000) / 10 : 0;
  }

  fmtTime(s: number | null): string {
    if (s == null) return '—';
    const m = Math.floor(s / 60); const sec = s % 60;
    return m ? `${m}m ${sec}s` : `${sec}s`;
  }
  fmtDate(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  daysLate(iso: string | null): string {
    if (!iso) return '';
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    return days <= 0 ? 'due today' : `${days} day${days === 1 ? '' : 's'} late`;
  }
  goEnrolment(id: string): void {
    void this.router.navigate(['/courses', this.courseId, 'enrolments', id]);
  }
  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }
}
