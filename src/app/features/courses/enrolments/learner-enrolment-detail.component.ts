// src/app/features/courses/enrolments/learner-enrolment-detail.component.ts
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TitleCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import {
  EnrolmentsApiService,
  EnrolmentDetail,
  EnrolmentDetailAttempt,
  EnrolmentDetailLesson,
  EnrolmentDetailQuiz,
  EnrolmentIntent,
} from '../../../core/api/enrolments.api.service';
import { apiError } from '../../../core/api/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { DueDateModalComponent } from './due-date-modal.component';
import { CancelModalComponent } from './cancel-modal.component';
import { ReEnrolModalComponent } from './re-enrol-modal.component';
import { AttemptDetailModalComponent } from './attempt-detail-modal.component';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';
import { completionMethodClass, completionMethodLabel } from './completion-method';

/** Learner enrolment detail (mockup 03). Full-page route. */
@Component({
  selector: 'app-learner-enrolment-detail',
  imports: [RouterLink, ConfirmDialog, KeyActivateDirective, PluralPipe, TitleCasePipe, DueDateModalComponent, CancelModalComponent, ReEnrolModalComponent, AttemptDetailModalComponent, HelpTipComponent],
  templateUrl: './learner-enrolment-detail.component.html',
  styleUrl: './learner-enrolment-detail.component.scss',
})
export class LearnerEnrolmentDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(EnrolmentsApiService);
  private toast = inject(MessageService);
  private confirm = inject(ConfirmationService);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);
  /** Enrolment actions and the intents history are admin-only; an instructor views the rest (LF3). */
  get isAdmin(): boolean { return this.auth.isAdminRole; }

  courseId = '';
  enrolmentId = '';
  readonly loading = signal(true);
  readonly detail = signal<EnrolmentDetail | null>(null);
  readonly intents = signal<EnrolmentIntent[]>([]);
  readonly showAllAttempts = signal(false);
  readonly openModules = signal<Set<string>>(new Set());

  // modals
  readonly showDue = signal(false);
  readonly showCancel = signal(false);
  readonly showReEnrol = signal(false);
  readonly attemptId = signal<string | null>(null);

  readonly RING = 2 * Math.PI * 42; // r=42 (matches mockup)

  readonly enrolment = computed(() => this.detail()?.enrolment ?? null);
  readonly modules = computed(() => this.detail()?.modules ?? []);
  readonly completedModules = computed(() => this.modules().filter((m) => m.status === 'completed').length);
  readonly totalTimeSeconds = computed(() =>
    this.modules().flatMap((m) => m.lessons).reduce((s, l) => s + (l.time_spent_seconds ?? 0), 0),
  );
  /** OP159: the best quiz score of this enrolment, shown in Re-enrol like on the Enrolments tab. */
  readonly bestQuizScore = computed(() => {
    const scores = (this.detail()?.quiz_attempts ?? []).map((a) => a.score_percent).filter((x): x is number => x !== null);
    return scores.length ? Math.round(Math.max(...scores)) : null;
  });
  readonly attemptsShown = computed(() => {
    const a = this.detail()?.quiz_attempts ?? [];
    return this.showAllAttempts() ? a : a.slice(0, 5);
  });
  readonly allOpen = computed(() => {
    const mods = this.modules();
    return mods.length > 0 && mods.every((m) => this.openModules().has(m.id));
  });

  /**
   * OP143: Re-enrol moves to the new enrolment's address on this same route, and Angular keeps this
   * page instead of making a new one, so follow the address rather than reading it once.
   */
  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      const enrolmentId = p.get('enrolmentId') ?? '';
      this.courseId = p.get('id') ?? '';
      if (enrolmentId === this.enrolmentId && this.detail()) return;
      this.enrolmentId = enrolmentId;
      this.showAllAttempts.set(false);
      this.intents.set([]);
      this.attemptId.set(null);
      void this.load();
    });
  }

  async load(): Promise<void> {
    const id = this.enrolmentId;
    this.loading.set(true);
    try {
      const d = await this.api.detail(id);
      if (id !== this.enrolmentId) return; // the address moved on while this was loading
      this.detail.set(d);
      this.openModules.set(new Set(d.modules.map((m) => m.id))); // expanded by default
      if (this.isAdmin) try {
        const intents = await this.api.intents(d.course.id, undefined, 20);
        if (id === this.enrolmentId) this.intents.set((intents.data ?? []).filter((i) => i.user.id === d.enrolment.user.id).slice(0, 3));
      } catch { /* non-fatal */ }
    } catch (err) {
      if (id === this.enrolmentId) this.toast.add({ severity: 'error', summary: 'Could not load enrolment', detail: apiError(err).message, life: 4000 });
    } finally {
      if (id === this.enrolmentId) this.loading.set(false);
    }
  }

  back(): void { void this.router.navigate(['/courses', this.courseId]); }

  // ---- progress ring --------------------------------------------------------

  ringOffset(pct: number): number { return this.RING * (1 - pct / 100); }
  ringColor(): string {
    const e = this.enrolment();
    if (!e) return '#3B82F6';
    if (e.status === 'completed') return '#10B981';
    if (e.status === 'cancelled') return '#CBD5E1';
    if (e.is_overdue) return '#F59E0B';
    return '#3B82F6';
  }
  statusHint(): string {
    const e = this.enrolment();
    if (!e) return '';
    if (e.status === 'completed') return 'completed';
    if (e.status === 'cancelled') return 'cancelled';
    if (e.is_overdue) return 'overdue';
    if (e.progress_percent >= 60) return 'on track';
    if (e.progress_percent > 0) return 'behind';
    return 'not started';
  }
  statusPill(): string {
    const e = this.enrolment();
    if (!e) return 'active';
    if (e.status === 'completed') return 'completed';
    if (e.status === 'cancelled') return 'cancelled';
    if (e.status === 'expired') return 'expired';
    if (e.is_overdue) return 'overdue';
    return 'active';
  }
  statusLabel(): string {
    const e = this.enrolment();
    if (!e) return 'Active';
    if (e.status === 'active' && e.is_overdue) return 'Overdue';
    return e.status.charAt(0).toUpperCase() + e.status.slice(1);
  }

  // ---- module tree ----------------------------------------------------------

  isOpen(id: string): boolean { return this.openModules().has(id); }
  toggleModule(id: string): void {
    const next = new Set(this.openModules());
    next.has(id) ? next.delete(id) : next.add(id);
    this.openModules.set(next);
  }
  toggleExpandAll(): void {
    if (this.allOpen()) this.openModules.set(new Set());
    else this.openModules.set(new Set(this.modules().map((m) => m.id)));
  }

  lessonIcon(status: string): 'done' | 'prog' | 'idle' | 'locked' {
    if (status === 'completed') return 'done';
    if (status === 'in_progress') return 'prog';
    if (status === 'locked') return 'locked';
    return 'idle';
  }
  lessonTypeClass(t: string): string {
    if (t === 'quiz') return 'lesson__type--quiz';
    if (t === 'video') return 'lesson__type--video';
    if (t === 'pdf') return 'lesson__type--pdf';
    return '';
  }
  typeLabel(t: string): string {
    const map: Record<string, string> = {
      video: 'Video', pdf: 'PDF', audio: 'Audio', text: 'Text', quiz: 'Quiz',
      image_gallery: 'Gallery', youtube: 'YouTube', external_link: 'Link',
    };
    return map[t] ?? t;
  }
  readonly methodClass = completionMethodClass;
  readonly methodLabel = completionMethodLabel;
  lessonRight(l: EnrolmentDetailLesson): string {
    if (l.content_type === 'quiz' && l.best_score_percent !== null) return `${l.best_score_percent}%`;
    if (l.status === 'not_started') return 'Not started';
    if (l.time_spent_seconds) return this.fmtClock(l.time_spent_seconds);
    return l.status === 'in_progress' ? 'In progress' : '—';
  }
  isQuizScore(l: EnrolmentDetailLesson): boolean {
    return l.content_type === 'quiz' && l.best_score_percent !== null;
  }

  // ---- quiz attempts --------------------------------------------------------

  // OP154: an attempt still being taken has no result yet; it was shown as "Failed".
  attemptResult(a: EnrolmentDetailAttempt): 'pass' | 'fail' | 'timeout' | 'progress' {
    if (a.status === 'in_progress') return 'progress';
    if (a.status === 'timed_out') return 'timeout';
    return a.passed ? 'pass' : 'fail';
  }
  attemptResultLabel(a: EnrolmentDetailAttempt): string {
    if (a.status === 'in_progress') return 'In progress';
    if (a.status === 'timed_out') return 'Timed out';
    return a.passed ? 'Passed' : 'Failed';
  }
  scoreColor(a: EnrolmentDetailAttempt): string {
    if (a.status === 'in_progress') return '#64748B';
    if (a.status === 'timed_out') return '#92400E';
    return a.passed ? '#047857' : '#B91C1C';
  }
  attemptTime(a: EnrolmentDetailAttempt): string {
    if (a.started_at && a.submitted_at) {
      const s = Math.max(0, Math.round((new Date(a.submitted_at).getTime() - new Date(a.started_at).getTime()) / 1000));
      return this.fmtClock(s);
    }
    return '—';
  }

  // ---- OP160 (user 3a): "Give one more attempt" ----------------------------

  readonly extraAttemptHelp =
    'Adds one attempt at this quiz for this learner only. They can start it at once, even if the quiz has a waiting time between attempts, and they get an in-app notification.';
  readonly givingAttempt = signal<string | null>(null);
  /** Quizzes this learner has used every attempt of without passing (admins only act on them). */
  readonly quizzesOutOfAttempts = computed(() => (this.detail()?.quizzes ?? []).filter((q) => q.can_give_attempt));

  quizLimit(q: EnrolmentDetailQuiz): number {
    return (q.max_attempts ?? 0) + q.extra_attempts;
  }
  outOfAttemptsText(q: EnrolmentDetailQuiz): string {
    const n = this.quizLimit(q);
    const extra = q.extra_attempts ? ` (${q.extra_attempts} extra given)` : '';
    return n === 1 ? `Used their only attempt${extra} without passing.` : `Used all ${n} attempts${extra} without passing.`;
  }
  giveExtraAttempt(q: EnrolmentDetailQuiz): void {
    const d = this.detail();
    if (!d || this.givingAttempt()) return;
    const title = q.lesson_title ?? 'this quiz';
    this.confirm.confirm({
      header: 'Give one more attempt?',
      message: `${d.enrolment.user.name} has used ${this.quizLimit(q) === 1 ? 'their only attempt' : `all ${this.quizLimit(q)} attempts`} at “${title}” without passing. Give them one more? They can start it at once and get an in-app notification.`,
      acceptLabel: 'Give one more attempt',
      rejectLabel: 'Cancel',
      accept: async () => {
        this.givingAttempt.set(q.quiz_id);
        try {
          await this.api.giveExtraAttempt(d.enrolment.id, q.quiz_id);
          this.toast.add({ severity: 'success', summary: 'One more attempt given', detail: `${d.enrolment.user.name} can take “${title}” again now.`, life: 4000 });
        } catch (err) {
          this.toast.add({ severity: 'warn', summary: 'Attempt not given', detail: apiError(err).message, life: 5000 });
        } finally {
          this.givingAttempt.set(null);
          void this.load();
        }
      },
    });
  }

  // ---- side panel -----------------------------------------------------------

  avgPerLesson(): string {
    const done = this.enrolment()?.lessons_completed_count ?? 0;
    if (!done) return '—';
    return this.fmtClock(Math.round(this.totalTimeSeconds() / done));
  }
  intentDot(res: string): string {
    if (res === 'created') return 'created';
    if (res === 'updated_due_date') return 'updated';
    return 'skipped';
  }
  intentHead(i: EnrolmentIntent): string {
    if (i.resolution === 'created') return i.source ? `Enrolled via ${i.source.name}` : 'Enrolled';
    if (i.resolution === 'updated_due_date') return 'Due date updated';
    return 'Re-assign attempt skipped (duplicate)';
  }

  // actions
  readonly reminderHelp =
    'Sends this learner an in-app reminder to continue this course, with their progress and due date. One reminder a day per learner.';
  readonly sendingReminder = signal(false);

  /** True while the last reminder is less than 24 hours old (the API refuses another one). */
  remindedRecently(): boolean {
    const at = this.enrolment()?.last_reminded_at;
    return !!at && Date.now() - new Date(at).getTime() < 86_400_000;
  }
  canRemind(): boolean {
    return this.enrolment()?.status === 'active' && !this.remindedRecently() && !this.sendingReminder();
  }
  reminderSub(): string {
    const at = this.enrolment()?.last_reminded_at;
    if (this.sendingReminder()) return 'Sending…';
    if (at && this.remindedRecently()) return `Reminder sent ${this.fmtDateTime(at)}`;
    return 'In-app notification';
  }
  async sendReminder(): Promise<void> {
    const d = this.detail();
    if (!d || !this.canRemind()) return;
    this.sendingReminder.set(true);
    try {
      const res = await this.api.remind(d.enrolment.id);
      this.detail.set({ ...d, enrolment: { ...d.enrolment, last_reminded_at: res.last_reminded_at } });
      this.toast.add({ severity: 'success', summary: 'Reminder sent', detail: `${d.enrolment.user.name} will see it in their notifications.`, life: 4000 });
    } catch (err) {
      this.toast.add({ severity: 'warn', summary: 'Reminder not sent', detail: apiError(err).message, life: 5000 });
      void this.load();
    } finally {
      this.sendingReminder.set(false);
    }
  }
  openDue(): void { if (this.enrolment()?.status === 'active') this.showDue.set(true); }
  openCancel(): void { if (this.enrolment()?.status === 'active') this.showCancel.set(true); }
  /** OP144: the learner's other active enrolment in this course; the API refuses Re-enrol while it exists. */
  readonly currentEnrolmentId = computed(() => this.detail()?.active_enrolment_id ?? null);
  /** OP189 (DEC-218 Q9): an archived course takes no new enrolments, so Re-enrol is not offered. */
  readonly courseArchived = computed(() => this.detail()?.course.status === 'archived');
  /** OP189: also for a completed enrolment (refresher training); the old completion and certificate stay. */
  readonly canReEnrol = computed(() => {
    const s = this.enrolment()?.status;
    return (s === 'cancelled' || s === 'expired' || s === 'completed') && !this.currentEnrolmentId() && !this.courseArchived();
  });
  openReEnrol(): void {
    if (this.canReEnrol()) this.showReEnrol.set(true);
  }
  onDueUpdated(): void { this.showDue.set(false); this.toast.add({ severity: 'success', summary: 'Due date updated', life: 3000 }); void this.load(); }
  onCancelled(): void { this.showCancel.set(false); this.toast.add({ severity: 'success', summary: 'Enrolment cancelled', life: 3000 }); void this.load(); }
  onReEnrolled(newId: string): void {
    this.showReEnrol.set(false);
    this.toast.add({ severity: 'success', summary: 'Re-enrolled', life: 3000 });
    if (newId) void this.router.navigate(['/courses', this.courseId, 'enrolments', newId]);
  }

  // ---- formatting -----------------------------------------------------------

  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }
  fmtDateTime(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? '—'
      : `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
  }
  fmtDate(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  /** e.g. 8m 04s / 2h 14m */
  fmtClock(s: number): string {
    if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
    const m = Math.floor(s / 60), sec = s % 60;
    return `${m}m ${sec.toString().padStart(2, '0')}s`;
  }
  relPast(iso: string | null): string {
    if (!iso) return '';
    const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
    const h = Math.floor(s / 3600);
    if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
    const d = Math.floor(h / 24);
    if (d === 1) return 'yesterday';
    if (d < 30) return `${d} days ago`;
    const mo = Math.floor(d / 30);
    return `${mo} month${mo === 1 ? '' : 's'} ago`;
  }
  dueRel(): { text: string; color: string } {
    const e = this.enrolment();
    if (!e?.due_date) return { text: '', color: '#94A3B8' };
    const days = Math.round((new Date(e.due_date).getTime() - Date.now()) / 86_400_000);
    if (e.status === 'completed') return { text: 'met', color: '#94A3B8' };
    if (days < 0) return { text: `${Math.abs(days)} days overdue`, color: '#DC2626' };
    if (days === 0) return { text: 'due today', color: '#B45309' };
    if (days <= 14) return { text: `in ${days} days`, color: '#B45309' };
    return { text: `in ${days} days`, color: '#94A3B8' };
  }
  expiresLabel(): string {
    const e = this.enrolment();
    if (!e) return '—';
    if (e.expires_at) return this.fmtDate(e.expires_at);
    if (this.detail()?.course.validity_period_days && e.status !== 'completed') return 'After completion';
    return 'Never';
  }
  expiresSub(): string {
    const v = this.detail()?.course.validity_period_days;
    return v ? `+${v} days validity` : '';
  }
}
