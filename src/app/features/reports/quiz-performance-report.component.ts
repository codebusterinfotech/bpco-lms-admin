// src/app/features/reports/quiz-performance-report.component.ts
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
import { ExportToastService } from '../../core/export/export-toast.service';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

interface AggRow {
  learner_id: string; learner_name: string; learner_email: string | null; department_name: string | null;
  course_title: string; quiz_id: string; quiz_title: string; best_score_percent: number | null;
  attempt_count: number; final_result: 'pass' | 'fail'; best_attempt_at: string | null;
}
interface AttemptRow {
  attempt_id: string; learner_id: string; learner_name: string; learner_email: string | null;
  department_name: string | null; course_title: string; quiz_title: string; attempt_number: number;
  attempted_at: string | null; score_percent: number | null; result: 'pass' | 'fail' | 'timeout'; time_taken_seconds: number | null;
}
interface Opt { label: string; value: string; }
type View = 'aggregate' | 'attempts';

/** Quiz Performance report (M5 mockups 12 aggregate + 13 all-attempts). */
@Component({
  selector: 'app-quiz-performance-report',
  imports: [KeyActivateDirective, DecimalPipe, FormsModule, Select, SelectAutoFilterDirective],
  templateUrl: './quiz-performance-report.component.html',
  styleUrl: './quiz-performance-report.component.scss',
})
export class QuizPerformanceReportComponent implements OnInit {
  private api = inject(ReportsApiService);
  private deptApi = inject(DepartmentsApiService);
  private coursesApi = inject(CoursesApiService);
  private myTeamApi = inject(MyTeamApiService);
  private auth = inject(AuthService);
  /** Report filters show only the lists this user may read (LF1, LF3): departments for admins and managers, the rest for admins. */
  get showDepts(): boolean { return this.auth.canListDepartments; }

  private exportToast = inject(ExportToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly loading = signal(true);
  readonly aggRows = signal<AggRow[]>([]);
  readonly attemptRows = signal<AttemptRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 50;
  readonly exporting = signal(false);

  readonly view = signal<View>('aggregate');
  readonly range = signal<'7' | '30' | '90' | 'all'>('30');
  readonly dept = signal<string>('all');
  readonly course = signal<string>('all');
  readonly quiz = signal<string>('all');
  readonly result = signal<string>('any');

  readonly deptOptions = signal<Opt[]>([{ label: 'All departments', value: 'all' }]);
  readonly courseOptions = signal<Opt[]>([{ label: 'All courses', value: 'all' }]);
  readonly quizOptions = signal<Opt[]>([{ label: 'All quizzes', value: 'all' }]);

  readonly rangeOptions: Opt[] = [
    { label: 'Last 7 days', value: '7' }, { label: 'Last 30 days', value: '30' },
    { label: 'Last 90 days', value: '90' }, { label: 'All time', value: 'all' },
  ];
  resultOpts(): Opt[] {
    const base: Opt[] = [{ label: 'Any result', value: 'any' }, { label: 'Pass', value: 'pass' }, { label: 'Fail', value: 'fail' }];
    if (this.view() === 'attempts') base.push({ label: 'Timeout', value: 'timeout' });
    return base;
  }

  private quizIndex = new Map<string, string>();

  readonly totalPages = () => Math.max(1, Math.ceil(this.total() / this.pageSize));
  readonly rangeStart = () => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize + 1);
  readonly rangeEnd = () => Math.min(this.page() * this.pageSize, this.total());
  readonly hasFilters = () => this.range() !== '30' || this.dept() !== 'all' || this.course() !== 'all' || this.quiz() !== 'all' || this.result() !== 'any';
  readonly unit = () => (this.view() === 'aggregate' ? 'learner-quiz pairs' : 'attempts');

  async ngOnInit(): Promise<void> {
    const v = this.route.snapshot.queryParamMap.get('view');
    if (v === 'attempts') this.view.set('attempts');
    await this.load();
    if (this.auth.canListDepartments) try {
      const d = await this.deptApi.list();
      this.deptOptions.set([{ label: 'All departments', value: 'all' }, ...d.items.map((x) => ({ label: x.name, value: x.id }))]);
    } catch { /* */ }
    try {
      const items = await reportCourses(this.auth, this.coursesApi, this.myTeamApi);
      this.courseOptions.set([{ label: 'All courses', value: 'all' }, ...items.map((x) => ({ label: x.title, value: x.id }))]);
    } catch { /* */ }
  }

  private query(): Record<string, unknown> {
    const q: Record<string, unknown> = { view: this.view(), page: this.page(), page_size: this.pageSize };
    if (this.range() !== 'all') {
      q['date_from'] = new Date(Date.now() - Number(this.range()) * 86_400_000).toISOString().slice(0, 10);
      q['date_to'] = new Date().toISOString().slice(0, 10);
    }
    if (this.dept() !== 'all') q['department_id'] = this.dept();
    if (this.course() !== 'all') q['course_id'] = this.course();
    if (this.quiz() !== 'all') q['quiz_id'] = this.quiz();
    if (this.result() !== 'any') q['result'] = this.result();
    return q;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.report('quiz-performance', this.query());
      const data = res.data as unknown[];
      if (this.view() === 'aggregate') {
        const rows = data as AggRow[];
        this.aggRows.set(rows);
        for (const r of rows) if (r.quiz_id) this.quizIndex.set(r.quiz_id, r.quiz_title);
        this.refreshQuizOptions();
      } else {
        this.attemptRows.set(data as AttemptRow[]);
      }
      this.total.set(res.pagination.total);
    } catch {
      this.aggRows.set([]); this.attemptRows.set([]); this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
  private reload(): void { this.page.set(1); void this.load(); }
  private refreshQuizOptions(): void {
    this.quizOptions.set([{ label: 'All quizzes', value: 'all' }, ...[...this.quizIndex].map(([value, label]) => ({ label, value }))]);
  }

  setView(v: View): void {
    if (this.view() === v) return;
    this.view.set(v);
    if (v === 'aggregate' && this.result() === 'timeout') this.result.set('any');
    void this.router.navigate([], { queryParams: { view: v === 'aggregate' ? null : v }, queryParamsHandling: 'merge', replaceUrl: true });
    this.reload();
  }
  setRange(v: string): void { this.range.set(v as '7' | '30' | '90' | 'all'); this.reload(); }
  setDept(v: string): void { this.dept.set(v); this.reload(); }
  setCourse(v: string): void { this.course.set(v); this.reload(); }
  setQuiz(v: string): void { this.quiz.set(v); this.reload(); }
  setResult(v: string): void { this.result.set(v); this.reload(); }
  reset(): void { this.range.set('30'); this.dept.set('all'); this.course.set('all'); this.quiz.set('all'); this.result.set('any'); this.reload(); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) { this.page.set(p); void this.load(); } }
  back(): void { void this.router.navigate(['/reports']); }

  async exportCsv(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.exportToast.run('quiz-performance', this.query());
    } finally { this.exporting.set(false); }
  }

  // display helpers
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  avatarVariant(id: string): string { const v = (id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 7; return ['', '--p2', '--p3', '--p4', '--p5', '--p7', '--p8'][v]; }
  courseAbbr(t: string): string { return t.split(' ').filter((w) => /[A-Za-z]/.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  courseThumbVariant(t: string): string { const v = this.courseAbbr(t).charCodeAt(0) % 3; return ['--dp', '--ws', '--ah'][v]; }
  attemptClass(n: number): string { return n >= 3 ? 'attempt-count--high' : ''; }
  scoreClass(pass: boolean): string { return pass ? 'score-val--pass' : 'score-val--fail'; }
  fmtDateTime(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  }
  fmtTime(s: number | null): string { if (s == null) return '—'; const m = Math.floor(s / 60), sec = s % 60; return m ? `${m}m ${sec}s` : `${sec}s`; }
}
