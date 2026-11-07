// src/app/features/dashboard/dashboard.component.ts
// M6.5 Admin Dashboard — tenant admin landing page. Read-only aggregation of
// M2-M6 across six widgets (admin-ui README). Manual refresh only; every
// clickable element is a deep link into another module.
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DashboardApiService,
  type ActivityEvent,
  type DashboardSummary,
  type KpiValue,
  type TrendPoint,
} from '../../core/api/dashboard.api.service';
import { activityLink } from './activity-links';
import { BillingLinkDirective } from '../../shared/billing-link.directive';
import { HelpTipComponent } from '../../shared/components/help-tip/help-tip.component';
import { AuthService } from '../../core/auth/auth.service';

interface KpiCard {
  key: string;
  label: string;
  kpi: KpiValue;
  /** Short help shown in a "?" tip beside the label (self-serve: say what the number counts). */
  help?: string;
}
interface QuickAction {
  icon: string;
  title: string;
  subtitle: string;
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
  private readonly authSvcForBilling = inject(AuthService);
  private readonly api = inject(DashboardApiService);
  private readonly router = inject(Router);

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly rateLimited = signal(false);

  protected readonly quickActions: QuickAction[] = [
    { icon: 'user-plus', title: 'Invite users', subtitle: 'Add teammates to your workspace', route: '/users/invite' },
    { icon: 'plus-circle', title: 'Create course', subtitle: 'Start authoring a new course', route: '/courses' },
    { icon: 'bar-chart', title: 'View full reports', subtitle: 'Deep-dive metrics and exports', route: '/reports' },
  ];

  /** The 4 KPI cards in fixed order (admin-ui README). */
  protected readonly kpiCards = computed<KpiCard[]>(() => {
    const k = this.summary()?.kpis;
    if (!k) return [];
    return [
      { key: 'learners', label: 'Learners active this month', kpi: k.learners_active_this_month },
      {
        key: 'courses',
        label: 'Active courses',
        kpi: k.active_courses,
        help: 'Published courses that are not archived or deleted.',
      },
      { key: 'completions', label: 'Course completions this month', kpi: k.course_completions_this_month },
      { key: 'certs', label: 'Certificates issued this month', kpi: k.certificates_issued_this_month },
    ];
  });

  /** Which widgets failed server-side (payload warnings[]). */
  protected widgetFailed(widget: string): boolean {
    return (this.summary()?.warnings ?? []).some((w) => w.widget === widget);
  }

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(false);
    try {
      this.summary.set(await this.api.getSummary());
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected async onRefresh(): Promise<void> {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    this.rateLimited.set(false);
    try {
      await this.api.refresh();
      this.summary.set(await this.api.getSummary());
    } catch (e: unknown) {
      const status = (e as { status?: number })?.status;
      if (status === 429) {
        this.rateLimited.set(true);
        setTimeout(() => this.rateLimited.set(false), 15_000);
      } else {
        this.error.set(true);
      }
    } finally {
      this.refreshing.set(false);
    }
  }

  protected retry(): void {
    void this.load();
  }

  // ---- KPI delta presentation ----------------------------------------------
  protected deltaClass(kpi: KpiValue): string {
    if (kpi.direction === 'flat') return 'flat';
    const good = kpi.is_favourable ? kpi.direction === 'up' : kpi.direction === 'down';
    return good ? 'good' : 'bad';
  }
  protected deltaArrow(kpi: KpiValue): string {
    return kpi.direction === 'up' ? '↑' : kpi.direction === 'down' ? '↓' : '—';
  }

  // ---- trend chart (inline SVG, no chart lib) ------------------------------
  protected readonly VW = 640;
  protected readonly VH = 200;
  private readonly PAD = { l: 8, r: 8, t: 12, b: 22 };

  private trendGeo = computed(() => {
    const pts = this.summary()?.trend_chart?.points ?? [];
    if (pts.length === 0) return null;
    const max = Math.max(1, ...pts.map((p) => p.value));
    const innerW = this.VW - this.PAD.l - this.PAD.r;
    const innerH = this.VH - this.PAD.t - this.PAD.b;
    const step = pts.length > 1 ? innerW / (pts.length - 1) : 0;
    const xy = pts.map((p, i) => ({
      x: this.PAD.l + step * i,
      y: this.PAD.t + innerH * (1 - p.value / max),
      p,
    }));
    return { xy, max, baseline: this.PAD.t + innerH };
  });

  protected trendLine = computed(() => {
    const g = this.trendGeo();
    if (!g) return '';
    return g.xy.map((d, i) => `${i === 0 ? 'M' : 'L'}${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(' ');
  });
  protected trendArea = computed(() => {
    const g = this.trendGeo();
    if (!g) return '';
    const line = g.xy.map((d) => `L${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(' ');
    const first = g.xy[0];
    const last = g.xy[g.xy.length - 1];
    return `M${first.x.toFixed(1)} ${g.baseline.toFixed(1)} ${line} L${last.x.toFixed(1)} ${g.baseline.toFixed(1)} Z`;
  });
  protected trendDots = computed(() => this.trendGeo()?.xy ?? []);
  protected trendHasData = computed(() => (this.summary()?.trend_chart?.points ?? []).some((p) => p.value > 0));

  protected weekLabel(p: TrendPoint): string {
    const d = new Date(p.week_start + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  // ---- activity feed presentation ------------------------------------------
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
  /** LF24: where an event links to (a certificate opens the report with its preview open). */
  protected readonly activityLink = activityLink;

  /** Navigate an alert's action_route (handles query strings, unlike routerLink). */
  protected openAlert(actionRoute: string | null): void {
    if (actionRoute) void this.router.navigateByUrl(actionRoute.replace(/^\/admin/, ''));
  }
  /** LF24: the customer portal address for alerts that open billing (BillingLinkDirective signs the owner in). */
  protected readonly billingUrl = computed(() => this.authSvcForBilling.workspace()?.billingUrl ?? null);

  protected completionPct(rate: number | null): string {
    return rate == null ? 'No data' : `${Math.round(rate * 100)}%`;
  }

  /** "3 minutes ago" for under 24h, else "14 Jul, 09:41". */
  protected relativeTime(iso: string): string {
    const then = new Date(iso).getTime();
    const secs = Math.floor((Date.now() - then) / 1000);
    if (secs < 45) return 'just now';
    if (secs < 3600) {
      const m = Math.max(1, Math.round(secs / 60));
      return `${m} minute${m === 1 ? '' : 's'} ago`;
    }
    if (secs < 86_400) {
      const h = Math.round(secs / 3600);
      return `${h} hour${h === 1 ? '' : 's'} ago`;
    }
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
