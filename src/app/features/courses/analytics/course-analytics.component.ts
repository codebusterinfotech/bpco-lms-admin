// src/app/features/courses/analytics/course-analytics.component.ts
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { EnrolmentsApiService, EnrolmentAggregates, EnrolmentListItem } from '../../../core/api/enrolments.api.service';
import {
  QuizAnalyticsApiService,
  QuizAnalyticsRow,
  QuizAttemptRow,
} from '../../../core/api/quiz-analytics.api.service';
import { apiError } from '../../../core/api/api-error';
import { AttemptDetailModalComponent } from '../enrolments/attempt-detail-modal.component';

type Range = '7' | '30' | '90' | 'all';

/** Course analytics tab (06) + per-quiz attempts drilldown (08). */
@Component({
  selector: 'app-course-analytics',
  imports: [AttemptDetailModalComponent],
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

  async ngOnInit(): Promise<void> {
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
