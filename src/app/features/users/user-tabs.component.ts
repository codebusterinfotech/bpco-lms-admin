// src/app/features/users/user-tabs.component.ts
import { Component, Input, OnInit, computed, inject, output, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { UsersApiService } from '../../core/api/users.api.service';
import { UserDesignationsApiService, UserDesignationsDto } from '../../core/api/user-designations.api.service';
import { AuthService } from '../../core/auth/auth.service';
import { placeDesignations } from '../../core/tenant/place-designations';
import { UserDesignationsComponent } from '../designations/user-designations.component';
import { UserEnrolmentRow, UserQuizRow, UserActivity } from '../../core/api/org.types';
import { KeyActivateDirective } from '../../shared/a11y/key-activate.directive';

type UTab = 'profile' | 'designations' | 'enrolments' | 'quiz' | 'activity';

/**
 * Reusable Enrolments / Quiz history / Activity tab set (M5 mockups 04–06).
 * Shared by the user detail page and the user edit page so the tabs behave identically.
 * The Profile tab is optional:
 *  - profileMode="link"   → renders a router link (detail page, Profile lives on the edit page)
 *  - profileMode="inline" → renders a tab whose content is projected via <ng-content> (edit page form)
 *  - profileMode="none"   → no Profile tab
 */
@Component({
  selector: 'app-user-tabs',
  imports: [KeyActivateDirective, RouterLink, FormsModule, Select, UserDesignationsComponent],
  templateUrl: './user-tabs.component.html',
  styleUrl: './user-tabs.component.scss',
})
export class UserTabsComponent implements OnInit {
  @Input({ required: true }) userId = '';
  @Input() profileMode: 'link' | 'inline' | 'none' = 'none';
  @Input() profileLink: unknown[] = [];
  @Input() showProfile = true;
  @Input() profileLabel = 'Profile';

  /** SW48: the person's designations by place, after each load and change. */
  readonly designationsChange = output<UserDesignationsDto>();

  private api = inject(UsersApiService);
  private designationsApi = inject(UserDesignationsApiService);
  private route = inject(ActivatedRoute, { optional: true });

  /** SW48: only in this client's builds, and only for an admin (the API refuses others). */
  readonly showDesignations = placeDesignations() && (inject(AuthService).currentUser()?.roles ?? []).includes('tenant_admin');
  readonly designationTotal = signal(0);

  readonly tab = signal<UTab>('enrolments');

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

  ngOnInit(): void {
    if (this.profileMode === 'inline') this.tab.set('profile');
    if (this.showDesignations) {
      // The "Designations" page links here with ?tab=designations. That tab loads its own data.
      if (this.route?.snapshot.queryParamMap?.get('tab') === 'designations') this.tab.set('designations');
      else void this.designationsApi.get(this.userId).then((d) => this.onDesignations(d)).catch(() => { /* the tab tells it when opened */ });
    }
    // preload enrolments so the Enrolments badge/count is populated even when Profile is the landing tab
    void this.loadEnrolments();
  }

  onDesignations(d: UserDesignationsDto): void {
    this.designationTotal.set(d.items.length);
    this.designationsChange.emit(d);
  }

  setTab(t: UTab): void {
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

  // ---- display helpers ----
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
  srcClass(t: string): string { if (t === 'audience') return 'src-badge--department'; return `src-badge--${t === 'auto_renew' ? 'autorenew' : t}`; }
  srcLabel(t: string): string { if (t === 'audience') return 'By designation'; return t === 'auto_renew' ? 'Auto renew' : t.charAt(0).toUpperCase() + t.slice(1); }
  estatusLabel(r: UserEnrolmentRow): string { return r.is_overdue && r.status === 'active' ? 'Overdue' : r.status.charAt(0).toUpperCase() + r.status.slice(1); }
  estatusClass(r: UserEnrolmentRow): string { return `estatus--${r.is_overdue && r.status === 'active' ? 'overdue' : r.status}`; }
  progressClass(r: UserEnrolmentRow): string { return r.is_overdue ? 'progress__fill--danger' : (r.progress_percent >= 100 ? 'progress__fill--done' : ''); }
}
