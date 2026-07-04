// src/app/features/users/user-detail.component.ts
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { UsersApiService } from '../../core/api/users.api.service';
import {
  UserDetailDto, UserEnrolmentRow, UserQuizRow, UserActivity, AssignableRole,
} from '../../core/api/org.types';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';

type Tab = 'enrolments' | 'quiz' | 'activity';

const ROLE_LABEL: Record<AssignableRole, string> = { tenant_admin: 'Tenant Admin', instructor: 'Instructor', learner: 'Learner' };

/** User detail page with M5 §3 tabs (enrolments / quiz history / activity). Mockups 04–06. */
@Component({
  selector: 'app-user-detail',
  imports: [TitleCasePipe, RouterLink, FormsModule, Select],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
})
export class UserDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(UsersApiService);
  private auth = inject(AuthService);

  readonly ROLE_LABEL = ROLE_LABEL;
  userId = '';
  readonly tab = signal<Tab>('enrolments');
  readonly user = signal<UserDetailDto | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  /** Off-scope / non-existent user → the mockup-17 "Member not found" card. */
  readonly notFound = signal(false);
  /** Manager (non-admin) viewing an in-scope report → show the blue scope banner. */
  readonly isManager = computed(() => this.auth.isManagerRole && !this.auth.isAdminRole);

  // enrolments tab
  readonly enrolStatus = signal('any');
  readonly enrolments = signal<UserEnrolmentRow[]>([]);
  readonly enrolTotal = signal(0);
  readonly enrolLoading = signal(false);
  readonly statusOptions = [
    { label: 'Any status', value: 'any' }, { label: 'Active', value: 'active' }, { label: 'Completed', value: 'completed' },
    { label: 'Overdue', value: 'overdue' }, { label: 'Cancelled', value: 'cancelled' }, { label: 'Expired', value: 'expired' },
  ];

  // quiz tab
  readonly quizResult = signal('any');
  readonly quiz = signal<UserQuizRow[]>([]);
  readonly quizTotal = signal(0);
  readonly quizLoading = signal(false);
  readonly resultOptions = [{ label: 'Any result', value: 'any' }, { label: 'Pass', value: 'pass' }, { label: 'Fail', value: 'fail' }];

  // activity tab
  readonly activity = signal<UserActivity | null>(null);
  readonly activityLoading = signal(false);

  readonly quizBest = computed(() => {
    const scores = this.quiz().map((q) => q.score_percent ?? 0);
    return scores.length ? Math.max(...scores) : null;
  });

  async ngOnInit(): Promise<void> {
    this.userId = this.route.snapshot.paramMap.get('id') ?? '';
    try {
      this.user.set(await this.api.userSummary(this.userId));
    } catch (err) {
      const e = apiError(err);
      if (e.statusCode === 404) { this.notFound.set(true); this.loading.set(false); return; }
      this.error.set(e.message ?? 'Could not load user.');
    } finally {
      this.loading.set(false);
    }
    void this.loadEnrolments();
  }

  setTab(t: Tab): void {
    this.tab.set(t);
    if (t === 'enrolments' && !this.enrolments().length) void this.loadEnrolments();
    if (t === 'quiz' && !this.quiz().length) void this.loadQuiz();
    if (t === 'activity' && !this.activity()) void this.loadActivity();
  }

  async loadEnrolments(): Promise<void> {
    this.enrolLoading.set(true);
    try {
      const res = await this.api.userEnrolments(this.userId, { status: this.enrolStatus() });
      this.enrolments.set(res.data); this.enrolTotal.set(res.pagination.total);
    } catch { /* */ } finally { this.enrolLoading.set(false); }
  }
  setEnrolStatus(v: string): void { this.enrolStatus.set(v); void this.loadEnrolments(); }

  async loadQuiz(): Promise<void> {
    this.quizLoading.set(true);
    try {
      const res = await this.api.userQuizHistory(this.userId, { result: this.quizResult() });
      this.quiz.set(res.data); this.quizTotal.set(res.pagination.total);
    } catch { /* */ } finally { this.quizLoading.set(false); }
  }
  setQuizResult(v: string): void { this.quizResult.set(v); void this.loadQuiz(); }

  async loadActivity(): Promise<void> {
    this.activityLoading.set(true);
    try { this.activity.set(await this.api.userActivity(this.userId)); } catch { /* */ } finally { this.activityLoading.set(false); }
  }

  back(): void { void this.router.navigate([this.isManager() ? '/my-team/roster' : '/users']); }
  goRoster(): void { void this.router.navigate(['/my-team/roster']); }
  goManagerHome(): void { void this.router.navigate([this.isManager() ? '/my-team' : '/']); }

  // ---- display helpers ----
  initials(name: string): string { return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  courseAbbr(title: string): string { return title.split(' ').filter((w) => /[A-Za-z]/.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  fmtDate(iso: string | null): string { if (!iso) return '—'; const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  fmtDateTime(iso: string | null): string { if (!iso) return '—'; const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  fmtTime(s: number | null): string { if (s == null) return '—'; const m = Math.floor(s / 60), sec = s % 60; return `${m}m ${sec.toString().padStart(2, '0')}s`; }
  fmtDuration(s: number | null): string { if (s == null) return '—'; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m`; }
  relative(iso: string | null): string {
    if (!iso) return '—';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
    const wks = Math.floor(days / 7);
    if (wks < 5) return `${wks} week${wks > 1 ? 's' : ''} ago`;
    return this.fmtDate(iso);
  }
  /** 2-letter ISO country → flag emoji (regional indicators). */
  flag(cc: string | null): string {
    if (!cc || cc.length !== 2) return '🌐';
    const A = 0x1f1e6;
    return String.fromCodePoint(A + (cc.toUpperCase().charCodeAt(0) - 65), A + (cc.toUpperCase().charCodeAt(1) - 65));
  }
  isDone(pos: string): boolean { return pos === 'Completed'; }
  srcClass(t: string): string { return `src-badge--${t === 'auto_renew' ? 'autorenew' : t}`; }
  srcLabel(t: string): string { return t === 'auto_renew' ? 'Auto renew' : t.charAt(0).toUpperCase() + t.slice(1); }
  estatusLabel(r: UserEnrolmentRow): string { return r.is_overdue && r.status === 'active' ? 'Overdue' : r.status.charAt(0).toUpperCase() + r.status.slice(1); }
  estatusClass(r: UserEnrolmentRow): string { return `estatus--${r.is_overdue && r.status === 'active' ? 'overdue' : r.status}`; }
  progressClass(r: UserEnrolmentRow): string { return r.is_overdue ? 'progress__fill--danger' : (r.progress_percent >= 100 ? 'progress__fill--done' : ''); }
}
