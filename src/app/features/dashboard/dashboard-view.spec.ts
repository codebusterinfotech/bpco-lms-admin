// LF49: dashboard wording and small rules.
import type { KpiValue, PlanPayload, WaitingRow } from '../../core/api/dashboard.api.service';
import * as v from './dashboard-view';

const NOW = new Date('2026-11-13T10:00:00');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const row = (over: Partial<WaitingRow>): WaitingRow => ({
  type: 'learners_overdue', severity: 'warning', count: 1, oldest_at: daysAgo(1),
  action_label: 'Open', action_kind: 'route', action_route: '/admin/x', ...over,
});
const kpi = (value: number, previous_value: number, delta_percent = 0): KpiValue => ({
  value, previous_value, delta_percent, direction: 'flat', is_favourable: true,
});

describe('dashboard view (LF49)', () => {
  it('greets by time of day and uses the first name', () => {
    expect(v.greeting(new Date('2026-11-13T09:00:00'))).toBe('Good morning');
    expect(v.greeting(new Date('2026-11-13T14:00:00'))).toBe('Good afternoon');
    expect(v.greeting(new Date('2026-11-13T19:00:00'))).toBe('Good evening');
    expect(v.firstName('Asha Rao')).toBe('Asha');
    expect(v.firstName('')).toBe('there');
  });

  it('Get started: ticks from counts, shown only while a step is open and not hidden', () => {
    const s = { logo_set: true, courses: 2, published: 1, learners: 0, assigned: 0, hidden: false };
    expect(v.setupSteps(s).map((x) => x.done)).toEqual([true, true, true, false, false]);
    expect(v.showSetup(s)).toBe(true);
    expect(v.showSetup({ ...s, hidden: true })).toBe(false);
    expect(v.showSetup({ ...s, learners: 3, assigned: 4 })).toBe(false);
    expect(v.showSetup(null)).toBe(false);
  });

  it('OP158 "Assign a course" opens Courses and says where assigning is, never the Coming soon page', () => {
    const s = { logo_set: true, courses: 2, published: 1, learners: 3, assigned: 0, hidden: false };
    const assign = v.setupSteps(s).find((x) => x.key === 'assign')!;
    expect(assign.route).toBe('/courses');
    expect(assign.detail).toContain('Enrolments');
    expect(assign.detail).toContain('Assign learners');
    expect(v.setupSteps(s).map((x) => x.route)).not.toContain('/enrolments');
  });

  it('waiting rows: plain titles with the right plural', () => {
    expect(v.waitingTitle(row({ count: 1 }))).toBe('1 learner past their due date');
    expect(v.waitingTitle(row({ type: 'invites_pending', count: 3 }))).toBe('3 invites not accepted');
    expect(v.waitingTitle(row({ type: 'storage_quota_warning', count: 86 }))).toBe('Storage 86% used');
  });

  it('age badge: grey under 3 days, amber from 3, red from 7; certificates count down', () => {
    expect(v.waitingAge(row({ oldest_at: daysAgo(2) }), NOW)).toEqual({ text: 'Overdue 2 days', tone: 'grey' });
    expect(v.waitingAge(row({ type: 'invites_pending', oldest_at: daysAgo(3) }), NOW)).toEqual({ text: 'Waiting 3 days', tone: 'amber' });
    expect(v.waitingAge(row({ type: 'drafts_stale', oldest_at: daysAgo(21) }), NOW)).toEqual({ text: 'Draft 21 days', tone: 'red' });
    const soon = new Date(NOW.getTime() + 5 * 86_400_000).toISOString();
    expect(v.waitingAge(row({ type: 'certificates_expiring', oldest_at: soon }), NOW)).toEqual({ text: 'First in 5 days', tone: 'amber' });
    expect(v.waitingAge(row({ type: 'storage_quota_warning', oldest_at: null }), NOW).tone).toBe('none');
  });

  it('header line counts waiting rows, or says all clear', () => {
    const base = { tenant_display_name: 'Acme' } as never as Parameters<typeof v.headerLine>[0];
    expect(v.headerLine({ ...base, waiting: [] })).toEqual({ lead: 'All clear.', rest: 'Nothing needs you right now.', calm: true });
    expect(v.headerLine({ ...base, waiting: [row({}), row({})] })).toEqual({ lead: '2 things', rest: 'need you in Acme today.', calm: false });
    expect(v.headerLine({ ...base, waiting: [row({})] }).rest).toBe('needs you in Acme today.');
  });

  it('KPI trend in words with an arrow; no percent when last month was 0', () => {
    expect(v.kpiTrend(kpi(48, 43, 11.6))).toEqual({ text: '↑ 5 more (+12%)', tone: 'up' });
    expect(v.kpiTrend(kpi(22, 25, -12))).toEqual({ text: '↓ 3 fewer (−12%)', tone: 'down' });
    expect(v.kpiTrend(kpi(4, 0))).toEqual({ text: '↑ 4 more', tone: 'up' });
    expect(v.kpiTrend(kpi(12, 12)).text).toBe('→ No change from last month');
  });

  it('on-time trend: points vs last month, or what is still missing', () => {
    expect(v.onTimeTrend({ value: null, previous_value: null, due_count: 0 }).text).toBe('Shows when a course falls due');
    expect(v.onTimeTrend({ value: 82, previous_value: 76, due_count: 10 })).toEqual({ text: '↑ 6 points vs last month', tone: 'up' });
    expect(v.onTimeTrend({ value: 80, previous_value: null, due_count: 5 }).text).toBe('5 courses due so far');
  });

  it('plan headline: trial days left, grace, or the plan name (no invented renewal date)', () => {
    const p: PlanPayload = { plan_name: 'Growth', state: 'active', trial_ends_at: null, grace_ends_at: null, users_used: 1, users_max: 10, storage_used_bytes: 0, storage_max_bytes: null };
    expect(v.planHeadline(p, NOW)).toEqual({ title: 'Growth plan', sub: 'Billing details are in your account', tone: 'info' });
    const trial = { ...p, state: 'trial' as const, trial_ends_at: new Date(NOW.getTime() + 12 * 86_400_000).toISOString() };
    expect(v.planHeadline(trial, NOW).title).toBe('Trial ends in 12 days');
    const grace = { ...p, state: 'grace' as const, grace_ends_at: new Date(NOW.getTime() + 2 * 86_400_000).toISOString() };
    expect(v.planHeadline(grace, NOW)).toMatchObject({ title: 'Payment due', sub: 'Access pauses in 2 days', tone: 'red' });
  });

  it('usage bars: amber from 80%, red from 95%, none without a limit', () => {
    expect(v.usagePct(42, 50)).toBe(84);
    expect(v.usageTone(84)).toBe('amber');
    expect(v.usageTone(95)).toBe('red');
    expect(v.usagePct(5, null)).toBeNull();
    expect(v.size(6.1 * 1024 ** 3)).toBe('6.1 GB');
    expect(v.size(35_286_811)).toBe('34 MB');
    expect(v.size(10 * 1024 ** 3)).toBe('10 GB');
  });

  it('bar widths never divide by zero', () => {
    expect(v.pct(1, 0)).toBe(0);
    expect(v.pct(1, 3)).toBe(33.3);
  });
});
