// LF49: admin dashboard states (design note A1 to A10).
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { DashboardApiService, type DashboardSummary } from '../../core/api/dashboard.api.service';
import { EnrolmentsApiService } from '../../core/api/enrolments.api.service';
import { DashboardComponent, SLOW_AFTER_MS } from './dashboard.component';

const kpi = (value: number) => ({ value, previous_value: value, delta_percent: 0, direction: 'flat' as const, is_favourable: true });
const pts = (vals: number[]) => vals.map((value, i) => ({ week_start: `2026-10-${String(5 + i * 7).padStart(2, '0')}`, value }));

function summary(over: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    tenant_id: 'acme', tenant_display_name: 'Acme Learning', generated_at: new Date().toISOString(), cache_hit: false,
    kpis: { learners_active_this_month: kpi(48), active_courses: kpi(12), course_completions_this_month: kpi(31), certificates_issued_this_month: kpi(22) },
    trend_chart: { title: '', period: '', unit: '', points: pts([8, 12, 9, 15, 18, 7]), completion_points: pts([3, 5, 6, 7, 10, 4]) },
    activity_feed: [], top_courses: [], alerts: [],
    setup: { logo_set: true, courses: 3, published: 2, learners: 10, assigned: 20, hidden: false },
    waiting: [
      { type: 'learners_overdue', severity: 'warning', count: 7, oldest_at: new Date(Date.now() - 12 * 86_400_000).toISOString(), action_label: 'Open overdue report', action_kind: 'route', action_route: '/admin/reports/overdue-at-risk' },
    ],
    on_time_rate: { value: 82, previous_value: 76, due_count: 10 },
    learning_hours_total: 1264,
    departments: [{ department_id: 'd1', name: 'Operations', done: 5, in_progress: 3, not_started: 1, overdue: 2 }],
    plan: { plan_name: 'Growth', state: 'active', trial_ends_at: null, grace_ends_at: null, users_used: 42, users_max: 50, storage_used_bytes: 0, storage_max_bytes: null },
    new_joiners: { total: 1, items: [{ user_id: 'u1', name: 'Karan Joshi', department: 'Operations', joining_date: '2026-10-23', assigned: 3, completed: 0, status: 'behind', remind_enrolment_id: 'e1' }] },
    due_ahead: [{ week_start: '2026-11-09', due: 9, done: 4 }, { week_start: '2026-11-16', due: 0, done: 0 }, { week_start: '2026-11-23', due: 0, done: 0 }, { week_start: '2026-11-30', due: 0, done: 0 }],
    warnings: [],
    ...over,
  };
}

describe('DashboardComponent (LF49 states)', () => {
  let api: { getSummary: ReturnType<typeof vi.fn>; hideSetup: ReturnType<typeof vi.fn>; refresh: ReturnType<typeof vi.fn> };
  let enrolments: { remind: ReturnType<typeof vi.fn> };

  const mount = async () => {
    const f = TestBed.createComponent(DashboardComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    return f;
  };
  const el = (f: { nativeElement: HTMLElement }, sel: string) => f.nativeElement.querySelector(sel) as HTMLElement | null;

  beforeEach(() => {
    api = { getSummary: vi.fn().mockResolvedValue(summary()), hideSetup: vi.fn().mockResolvedValue(undefined), refresh: vi.fn() };
    enrolments = { remind: vi.fn().mockResolvedValue({ id: 'e1', last_reminded_at: '' }) };
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardApiService, useValue: api },
        { provide: EnrolmentsApiService, useValue: enrolments },
        { provide: AuthService, useValue: { currentUser: signal({ name: 'Admin User' }), workspace: signal({ billingUrl: 'https://account.example/billing' }) } },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('A1 loading: skeletons, no cards; A9 after 8 s says it can take a while', async () => {
    vi.useFakeTimers();
    api.getSummary.mockReturnValue(new Promise(() => undefined));
    const f = TestBed.createComponent(DashboardComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.sk').length).toBeGreaterThan(0);
    expect(el(f, '[data-testid="waiting"]')).toBeNull();
    expect(el(f, '[data-testid="slow"]')).toBeNull();
    vi.advanceTimersByTime(SLOW_AFTER_MS + 10);
    f.detectChanges();
    expect(el(f, '[data-testid="slow"]')?.textContent).toContain('Still loading');
  });

  it('A2 new workspace: Get started 0 of 5, quiet "nothing waiting", empty sections say what to do', async () => {
    api.getSummary.mockResolvedValue(summary({
      setup: { logo_set: false, courses: 0, published: 0, learners: 0, assigned: 0, hidden: false },
      waiting: [], departments: [], new_joiners: { total: 0, items: [] }, top_courses: [],
      trend_chart: { title: '', period: '', unit: '', points: pts([0, 0, 0, 0, 0, 0]), completion_points: pts([0, 0, 0, 0, 0, 0]) },
      due_ahead: [],
    }));
    const f = await mount();
    expect(el(f, '[data-testid="get-started"]')?.textContent).toContain('0 of 5');
    expect(el(f, '[data-testid="waiting"]')?.textContent).toContain('Nothing waiting yet');
    expect(el(f, '[data-testid="trend"]')?.textContent).toContain('Your chart starts with the first enrolment.');
    expect(el(f, '[data-testid="busiest"]')?.textContent).toContain('No courses yet.');
    expect(el(f, '[data-testid="departments"]')?.textContent).toContain('Add departments to see progress by team.');
    expect(el(f, '[data-testid="new-joiners"]')?.textContent).toContain('No one joined in the last 30 days.');
    expect(el(f, '[data-testid="due-ahead"]')).toBeNull(); // hidden (user 2026-11-14)
    expect(el(f, '[data-testid="new-joiners"].slimbar')).not.toBeNull(); // nobody new: one slim line, no empty card
  });

  it('A3 half way: 3 of 5, next open step highlighted, "Hide this" hides it (button off while sending)', async () => {
    api.getSummary.mockResolvedValue(summary({ setup: { logo_set: true, courses: 1, published: 1, learners: 0, assigned: 0, hidden: false } }));
    let release!: () => void;
    api.hideSetup.mockReturnValue(new Promise<void>((r) => (release = r)));
    const f = await mount();
    expect(el(f, '[data-testid="get-started"]')?.textContent).toContain('3 of 5');
    expect(el(f, '.step.next')?.textContent).toContain('Add learners');
    const hide = el(f, '.gs-hide') as HTMLButtonElement;
    hide.click();
    hide.click(); // double click sends once
    f.detectChanges();
    expect((el(f, '.gs-hide') as HTMLButtonElement).disabled).toBe(true);
    expect(api.hideSetup).toHaveBeenCalledTimes(1);
    release();
    await f.whenStable();
    f.detectChanges();
    expect(el(f, '[data-testid="get-started"]')).toBeNull();
  });

  it('A4 running: header counts waiting rows, age badge red from 7 days, six tiles, chart, HR and owner sections', async () => {
    const f = await mount();
    expect(el(f, '[data-testid="header-line"]')?.textContent).toContain('1 thing');
    expect(el(f, '[data-testid="get-started"]')).toBeNull();
    expect(el(f, '[data-type="learners_overdue"] .age--red')?.textContent).toContain('Overdue 12 days');
    expect(f.nativeElement.querySelectorAll('.tile').length).toBe(6);
    // 1b (user 2026-11-14): four monthly tiles on top, On-time rate and Learning hours beside departments
    expect(f.nativeElement.querySelectorAll('[data-testid="key-numbers"] .tile').length).toBe(4);
    expect(f.nativeElement.querySelectorAll('[data-testid="side-numbers"] .tile').length).toBe(2);
    expect(el(f, '[data-kpi="on_time"]')?.textContent).toContain('82%');
    expect(el(f, '[data-kpi="hours"]')?.textContent).toContain('1,264 h');
    expect(el(f, '[data-testid="trend"] svg')).not.toBeNull();
    expect(el(f, '[data-testid="departments"]')?.textContent).toContain('2 overdue');
    expect(el(f, '[data-testid="plan"]')).toBeNull(); // Plan and usage waits for Phase 1.5 (LF85)
    expect(el(f, '[data-testid="new-joiners"]')?.textContent).toContain('Behind');
    expect(el(f, '[data-testid="due-ahead"]')).toBeNull(); // hidden (user 2026-11-14)
    expect(el(f, '[data-testid="dept-overall"]')?.textContent).toContain('Overdue');
    // 2a: ten icon action cards; 3a: Waiting for you comes after Quick links
    expect(f.nativeElement.querySelectorAll('[data-testid="quick-links"] .qa').length).toBe(10);
    const order = Array.from(f.nativeElement.querySelectorAll('[data-testid]') as NodeListOf<HTMLElement>).map((e) => e.dataset['testid']);
    expect(order.indexOf('quick-links')).toBeLessThan(order.indexOf('waiting'));
    expect(order.indexOf('trend')).toBeLessThan(order.indexOf('quick-links'));
    expect(f.nativeElement.textContent).not.toContain('Refresh'); // Q1 a: no Refresh button
  });

  it('A5 nothing waiting: header and card say all clear', async () => {
    api.getSummary.mockResolvedValue(summary({ waiting: [] }));
    const f = await mount();
    expect(el(f, '[data-testid="header-line"]')?.textContent).toContain('All clear.');
    expect(el(f, '[data-testid="waiting"]')?.textContent).toContain('All clear');
  });

  it('A6 one part fails: only that card shows "Could not load this part."', async () => {
    api.getSummary.mockResolvedValue(summary({ departments: null, warnings: [{ widget: 'departments', reason: 'query_timeout' }] }));
    const f = await mount();
    expect(el(f, '[data-testid="departments"]')?.textContent).toContain('Could not load this part.');
    expect(el(f, '[data-testid="trend"]')?.textContent).not.toContain('Could not load');
    expect(el(f, '[data-testid="waiting"]')?.textContent).not.toContain('Could not load');
  });

  it('A7 whole summary fails: one error box, Try again loads again', async () => {
    api.getSummary.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
    const f = await mount();
    expect(el(f, '[data-testid="dash-error"]')).not.toBeNull();
    expect(el(f, '[data-testid="waiting"]')).toBeNull();
    (el(f, '[data-testid="dash-error"] button') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    expect(el(f, '[data-testid="waiting"]')).not.toBeNull();
  });

  it('A8 a later update fails: numbers stay, amber banner with Try again', async () => {
    const f = await mount();
    api.getSummary.mockRejectedValueOnce(new HttpErrorResponse({ status: 502 }));
    await (f.componentInstance as unknown as { load(q: boolean): Promise<void> }).load(true);
    f.detectChanges();
    expect(el(f, '[data-testid="stale-banner"]')?.textContent).toContain('We could not update them.');
    expect(el(f, '[data-testid="waiting"]')).not.toBeNull();
  });

  it('A10 Remind on a new joiner: sends once, then says sent; a refusal shows its reason', async () => {
    const f = await mount();
    const btn = () => el(f, '[data-testid="new-joiners"] .act button') as HTMLButtonElement;
    btn().click();
    btn().click();
    await f.whenStable();
    f.detectChanges();
    expect(enrolments.remind).toHaveBeenCalledTimes(1);
    expect(enrolments.remind).toHaveBeenCalledWith('e1');
    expect(el(f, '[data-testid="new-joiners"]')?.textContent).toContain('Reminder sent');
  });

  it('A10 a refused reminder shows the server reason on the row', async () => {
    enrolments.remind.mockRejectedValue(new HttpErrorResponse({ status: 409, error: { message: 'A reminder was already sent in the last 24 hours. You can send the next one later.' } }));
    const f = await mount();
    (el(f, '[data-testid="new-joiners"] .act button') as HTMLButtonElement).click();
    await f.whenStable();
    f.detectChanges();
    expect(el(f, '.rm-err')?.textContent).toContain('already sent in the last 24 hours');
  });

  it('help panel opens from (i) and closes with Escape', async () => {
    const f = await mount();
    (el(f, '.ibtn') as HTMLButtonElement).click();
    f.detectChanges();
    expect(el(f, '[data-testid="help-panel"]')?.textContent).toContain('How these numbers work');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    f.detectChanges();
    expect(el(f, '[data-testid="help-panel"]')).toBeNull();
  });

  it('OP111: no "?" tips on the dashboard; the (i) panel holds all help in 5 coloured sections', async () => {
    const f = await mount();
    expect(f.nativeElement.querySelectorAll('app-help-tip').length).toBe(0);
    (el(f, '.ibtn') as HTMLButtonElement).click();
    f.detectChanges();
    const panel = el(f, '[data-testid="help-panel"]')!;
    const secs = Array.from(panel.querySelectorAll('section.hp-sec')) as HTMLElement[];
    expect(secs.map((x) => x.dataset['help'])).toEqual(['kpis', 'pace', 'charts', 'waiting', 'people']);
    expect(secs[0].classList).toContain('hp--blue');
    for (const label of ['People who signed in', 'Active courses', 'Completions', 'Certificates', 'On-time rate', 'Learning hours', 'New joiners']) {
      expect(panel.textContent).toContain(label);
    }
    expect(el(f, '[data-testid="help-basics"]')?.textContent).toContain('Weeks start on Monday');
    expect(panel.querySelectorAll('[data-help="waiting"] .hp-list li').length).toBe(5);
  });
});
