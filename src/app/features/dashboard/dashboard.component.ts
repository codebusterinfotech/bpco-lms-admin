// src/app/features/dashboard/dashboard.component.ts
// Admin dashboard (M6.5, redesigned in LF49): what needs the admin today, key numbers,
// learning trend, HR and owner sections. One cached summary call; the page updates
// itself every 5 minutes while open (no Refresh button, user 2026-11-13 Q1 a).
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DashboardApiService,
  type ActivityEvent,
  type DashboardSummary,
  type KpiValue,
  type TopCourse,
  type WaitingRow,
} from '../../core/api/dashboard.api.service';
import { EnrolmentsApiService } from '../../core/api/enrolments.api.service';
import { reasonOf } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { BillingLinkDirective } from '../../shared/billing-link.directive';
import { HelpTipComponent } from '../../shared/components/help-tip/help-tip.component';
import { activityLink } from './activity-links';
import * as view from './dashboard-view';

/** The page reloads its summary this often while visible (same as the server cache). */
export const AUTO_UPDATE_MS = 5 * 60_000;
/** After this long without an answer the loading state says it can take a while. */
export const SLOW_AFTER_MS = 8_000;

interface Tile {
  key: string;
  label: string;
  value: string;
  help: string;
  trend: { text: string; tone: 'up' | 'down' | 'flat' };
  route: string;
}

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BillingLinkDirective, HelpTipComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(DashboardApiService);
  private readonly enrolments = inject(EnrolmentsApiService);
  private readonly router = inject(Router);

  protected readonly v = view;
  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly loading = signal(true);
  /** The first load failed: one error box, no empty cards. */
  protected readonly error = signal(false);
  /** A later update failed while older numbers are on screen. */
  protected readonly updateFailed = signal(false);
  protected readonly slow = signal(false);
  protected readonly hiding = signal(false);
  protected readonly helpOpen = signal(false);
  /** Ticks every 30 s so "Updated 2 min ago" and day counts stay right. */
  protected readonly now = signal(new Date());
  /** Remind buttons on New joiners: per person, while sending / after. */
  protected readonly remind = signal<Record<string, { busy?: boolean; done?: boolean; message?: string }>>({});
  /** Hovered week on the trend chart. */
  protected readonly hover = signal<number | null>(null);

  protected readonly name = computed(() => view.firstName(this.auth.currentUser()?.name));
  protected readonly hello = computed(() => view.greeting(this.now()));
  protected readonly line = computed(() => {
    const s = this.summary();
    return s ? view.headerLine(s) : null;
  });
  protected readonly updatedAgo = computed(() => {
    const s = this.summary();
    if (!s) return '';
    const mins = Math.floor((this.now().getTime() - new Date(s.generated_at).getTime()) / 60_000);
    return mins < 1 ? 'just now' : `${mins} min ago`;
  });

  protected readonly billingUrl = computed(() => this.auth.workspace()?.billingUrl ?? null);

  // ---- Get started ----------------------------------------------------------
  protected readonly showSetup = computed(() => view.showSetup(this.summary()?.setup));
  protected readonly steps = computed(() => {
    const s = this.summary()?.setup;
    return s ? view.setupSteps(s) : [];
  });
  protected readonly stepsDone = computed(() => this.steps().filter((x) => x.done).length);
  protected readonly nextStep = computed(() => this.steps().find((x) => !x.done)?.key ?? null);
  /** Ring: circumference of r=50 is 314.16. */
  protected readonly ringOffset = computed(() => 314.16 * (1 - this.stepsDone() / 5));

  // ---- Key numbers ----------------------------------------------------------
  protected readonly tiles = computed<Tile[]>(() => {
    const s = this.summary();
    const k = s?.kpis;
    if (!s || !k) return [];
    const t = (kpi: KpiValue) => view.kpiTrend(kpi);
    const tiles: Tile[] = [
      { key: 'signed_in', label: 'People who signed in', value: `${k.learners_active_this_month.value}`, trend: t(k.learners_active_this_month), route: '/users',
        help: 'Everyone who signed in this month (IST), admins included.' },
      { key: 'courses', label: 'Active courses', value: `${k.active_courses.value}`, trend: t(k.active_courses), route: '/courses',
        help: 'Published courses that are not archived or deleted.' },
      { key: 'completions', label: 'Completions', value: `${k.course_completions_this_month.value}`, trend: t(k.course_completions_this_month), route: '/reports/learner-progress',
        help: 'Courses finished this month, all learners.' },
      { key: 'certs', label: 'Certificates', value: `${k.certificates_issued_this_month.value}`, trend: t(k.certificates_issued_this_month), route: '/reports/certificate-issuance',
        help: 'Certificates issued this month. Revoked ones are not counted.' },
    ];
    if (s.on_time_rate) {
      const r = s.on_time_rate;
      tiles.push({ key: 'on_time', label: 'On-time rate', value: r.value == null ? 'Not yet' : `${r.value}%`, trend: view.onTimeTrend(r), route: '/reports/overdue-at-risk',
        help: 'Of the courses that fell due this month, the share finished on or before the due date.' });
    }
    if (s.learning_hours_total != null) {
      tiles.push({ key: 'hours', label: 'Learning hours', value: `${s.learning_hours_total.toLocaleString('en-IN')} h`, trend: { text: 'All time, all learners', tone: 'flat' }, route: '/reports/learner-progress',
        help: 'Total time learners have spent with lessons open, since the workspace started. There is no monthly figure yet.' });
    }
    return tiles;
  });
  /** One neutral icon per tile (user 2026-11-14: sleek, no colour per tile). */
  protected readonly tileIcon: Record<string, string> = {
    signed_in: 'pi-sign-in', courses: 'pi-book', completions: 'pi-check-circle', certs: 'pi-verified', on_time: 'pi-clock', hours: 'pi-hourglass',
  };
  /** Top strip (user 2026-11-14, DEV style): the four monthly numbers. */
  protected readonly topTiles = computed(() => this.tiles().filter((t) => t.key !== 'on_time' && t.key !== 'hours'));
  /** On-time rate and Learning hours sit beside Progress by department (user 2026-11-14, 1b). */
  protected readonly sideTiles = computed(() => this.tiles().filter((t) => t.key === 'on_time' || t.key === 'hours'));

  /** Quick links as icon action cards (user 2026-11-14, 2a). `main` = brand colour. */
  protected readonly quickLinks: { route: string; icon: string; title: string; line: string; main?: boolean }[] = [
    { route: '/users/invite', icon: 'pi-user-plus', title: 'Invite users', line: 'Add people by email', main: true },
    { route: '/courses', icon: 'pi-plus-circle', title: 'Create course', line: 'Start a new course', main: true },
    { route: '/departments', icon: 'pi-sitemap', title: 'Departments', line: 'Group people by team' },
    { route: '/cohorts', icon: 'pi-users', title: 'Cohorts', line: 'Batches across teams' },
    { route: '/course-categories', icon: 'pi-tags', title: 'Categories', line: 'Sort your courses' },
    { route: '/reports', icon: 'pi-chart-bar', title: 'Reports Hub', line: 'Progress and exports' },
    { route: '/audit', icon: 'pi-history', title: 'Audit log', line: 'Who changed what' },
    { route: '/settings', icon: 'pi-cog', title: 'General', line: 'Branding and security' },
    { route: '/settings/certificates', icon: 'pi-verified', title: 'Certificates', line: 'Template and signatories' },
    { route: '/notifications-settings', icon: 'pi-bell', title: 'Notifications', line: 'Bell notices on or off' },
  ];

  /** Overall line on Progress by department (user 2026-11-14: the card looked empty with one department). */
  protected readonly deptTotals = computed(() => {
    const ds = this.summary()?.departments ?? [];
    const t = ds.reduce((a, d) => ({ done: a.done + d.done, prog: a.prog + d.in_progress, ns: a.ns + d.not_started, od: a.od + d.overdue }),
      { done: 0, prog: 0, ns: 0, od: 0 });
    const total = t.done + t.prog + t.ns + t.od;
    const donePct = total ? Math.round((t.done / total) * 100) : 0;
    return { ...t, total, donePct, ringOffset: 263.89 * (1 - donePct / 100) }; // r=42 circumference
  });

  /** Header line "1 thing needs you" jumps down to Waiting for you (row 4). */
  protected scrollToWaiting(): void {
    document.getElementById('waiting')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---- Learning trend (inline SVG, two series) ---------------------------------
  protected readonly VW = 640;
  protected readonly VH = 200;
  private readonly PAD = { l: 20, r: 20, t: 14, b: 14 };
  private readonly trendGeo = computed(() => {
    const tc = this.summary()?.trend_chart;
    const a = tc?.points ?? [];
    const b = tc?.completion_points ?? [];
    if (a.length === 0) return null;
    const max = Math.max(1, ...a.map((p) => p.value), ...b.map((p) => p.value));
    const w = this.VW - this.PAD.l - this.PAD.r;
    const h = this.VH - this.PAD.t - this.PAD.b;
    const step = a.length > 1 ? w / (a.length - 1) : 0;
    const xy = (v: number, i: number) => ({ x: this.PAD.l + step * i, y: this.PAD.t + h * (1 - v / max) });
    return {
      enrol: a.map((p, i) => ({ ...xy(p.value, i), p })),
      done: b.map((p, i) => ({ ...xy(p.value, i), p })),
      base: this.PAD.t + h,
      grid: [0, 0.25, 0.5, 0.75, 1].map((f) => this.PAD.t + h * f),
    };
  });
  protected readonly trendHasData = computed(() => {
    const tc = this.summary()?.trend_chart;
    return [...(tc?.points ?? []), ...(tc?.completion_points ?? [])].some((p) => p.value > 0);
  });
  /** Solid up to last week, dotted for this (partial) week. */
  protected path(series: 'enrol' | 'done', part: 'solid' | 'partial'): string {
    const pts = this.trendGeo()?.[series] ?? [];
    if (pts.length < 2) return '';
    const sel = part === 'solid' ? pts.slice(0, -1) : pts.slice(-2);
    return sel.map((d, i) => `${i === 0 ? 'M' : 'L'}${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(' ');
  }
  protected readonly area = computed(() => {
    const g = this.trendGeo();
    if (!g || g.enrol.length < 2) return '';
    const pts = g.enrol.slice(0, -1);
    return `M${pts[0].x} ${g.base} ${pts.map((d) => `L${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(' ')} L${pts[pts.length - 1].x} ${g.base} Z`;
  });
  protected readonly geo = this.trendGeo;
  protected readonly hoverInfo = computed(() => {
    const i = this.hover();
    const g = this.trendGeo();
    if (i == null || !g) return null;
    const e = g.enrol[i];
    return {
      left: (e.x / this.VW) * 100,
      week: view.weekLabel(e.p.week_start),
      enrol: e.p.value,
      done: g.done[i]?.p.value ?? 0,
      partial: i === g.enrol.length - 1,
    };
  });

  // ---- Busiest courses ----------------------------------------------------------
  protected courseParts(c: TopCourse): { done: number; prog: number; ns: number; od: number; total: number } {
    const done = c.done ?? 0, prog = c.in_progress ?? 0, ns = c.not_started ?? 0, od = c.overdue ?? 0;
    return { done, prog, ns, od, total: done + prog + ns + od };
  }

  // ---- Due dates ahead ----------------------------------------------------------
  protected readonly hasDueAhead = computed(() => (this.summary()?.due_ahead ?? []).some((w) => w.due > 0));
  protected readonly dueMax = computed(() => Math.max(1, ...(this.summary()?.due_ahead ?? []).map((w) => w.due)));

  // ---- Activity -----------------------------------------------------------------
  protected readonly activityLink = activityLink;
  protected readonly feed = computed(() => (this.summary()?.activity_feed ?? []).slice(0, 6));

  constructor() {
    const destroyRef = inject(DestroyRef);
    const tick = setInterval(() => this.now.set(new Date()), 30_000);
    const auto = setInterval(() => {
      if (document.visibilityState === 'visible') void this.load(true);
    }, AUTO_UPDATE_MS);
    const onVisible = () => {
      const s = this.summary();
      if (document.visibilityState === 'visible' && s && Date.now() - new Date(s.generated_at).getTime() >= AUTO_UPDATE_MS) void this.load(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    destroyRef.onDestroy(() => {
      clearInterval(tick);
      clearInterval(auto);
      document.removeEventListener('visibilitychange', onVisible);
    });
    void this.load(false);
  }

  /** First load shows skeletons; later ones keep the numbers and only flag a failure. */
  protected async load(quiet: boolean): Promise<void> {
    if (this.loading() && quiet) return;
    this.loading.set(true);
    if (!quiet) this.error.set(false);
    const slowTimer = setTimeout(() => this.slow.set(true), SLOW_AFTER_MS);
    try {
      this.summary.set(await this.api.getSummary());
      this.updateFailed.set(false);
      this.error.set(false);
    } catch {
      if (this.summary()) this.updateFailed.set(true);
      else this.error.set(true);
    } finally {
      clearTimeout(slowTimer);
      this.slow.set(false);
      this.loading.set(false);
      this.now.set(new Date());
    }
  }

  protected retry(): void {
    void this.load(!!this.summary());
  }

  protected failed(part: string): boolean {
    return (this.summary()?.warnings ?? []).some((w) => w.widget === part);
  }

  protected async hideSetup(): Promise<void> {
    if (this.hiding()) return;
    this.hiding.set(true);
    try {
      await this.api.hideSetup();
      const s = this.summary();
      if (s?.setup) this.summary.set({ ...s, setup: { ...s.setup, hidden: true } });
    } catch {
      /* the card stays; nothing else depends on it */
    } finally {
      this.hiding.set(false);
    }
  }

  protected async sendReminder(userId: string, enrolmentId: string): Promise<void> {
    if (this.remind()[userId]?.busy) return;
    this.remind.update((m) => ({ ...m, [userId]: { busy: true } }));
    try {
      await this.enrolments.remind(enrolmentId);
      this.remind.update((m) => ({ ...m, [userId]: { done: true } }));
    } catch (e) {
      this.remind.update((m) => ({ ...m, [userId]: { message: reasonOf(e, 'Could not send the reminder. Please try again.') } }));
    }
  }

  /** A waiting row's button (query strings handled, unlike routerLink). */
  protected openRow(r: WaitingRow): void {
    if (r.action_route) void this.router.navigateByUrl(r.action_route.replace(/^\/admin/, ''));
  }

  protected openDepartment(id: string | null): void {
    void this.router.navigate(['/reports/learner-progress'], id ? { queryParams: { department_id: id } } : {});
  }

  @HostListener('document:keydown.escape')
  protected closeHelp(): void {
    this.helpOpen.set(false);
  }

  // ---- activity text (unchanged wording) ----------------------------------------
  protected activityText(e: ActivityEvent): string {
    switch (e.type) {
      case 'enrolment_created':
        return `${e.actor_display_name} enrolled in ${e.subject_title}`;
      case 'course_completed':
        return `${e.actor_display_name} completed ${e.subject_title}`;
      case 'certificate_issued':
        return `${e.actor_display_name} earned a certificate for ${e.subject_title}`;
      case 'quiz_passed':
        return `${e.actor_display_name} passed the quiz for ${e.subject_title}`;
      case 'quiz_failed':
        return `${e.actor_display_name} failed the quiz for ${e.subject_title}`;
      default:
        return e.subject_title;
    }
  }

  protected relativeTime(iso: string): string {
    const secs = Math.floor((this.now().getTime() - new Date(iso).getTime()) / 1000);
    if (secs < 45) return 'just now';
    if (secs < 3600) return `${Math.max(1, Math.round(secs / 60))} min ago`;
    if (secs < 86_400) {
      const h = Math.round(secs / 3600);
      return `${h} hour${h === 1 ? '' : 's'} ago`;
    }
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
