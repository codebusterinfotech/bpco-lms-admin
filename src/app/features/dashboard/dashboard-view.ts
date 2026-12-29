// src/app/features/dashboard/dashboard-view.ts
// LF49: the dashboard's wording and small rules, kept out of the component so they are
// unit-tested on their own (dashboard-view.spec.ts).
import { certificatesShown } from '../../core/tenant/certificates';
import type {
  DashboardSummary,
  JoinerStatus,
  KpiValue,
  OnTimeRate,
  PlanPayload,
  SetupPayload,
  WaitingRow,
  WaitingType,
} from '../../core/api/dashboard.api.service';

const DAY = 86_400_000;

export function greeting(now: Date): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function firstName(name: string | null | undefined): string {
  const n = (name ?? '').trim().split(/\s+/)[0];
  return n || 'there';
}

/** Whole days between an ISO time and now (never negative). */
export function daysSince(iso: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY));
}
export function daysUntil(iso: string, now: Date): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY));
}
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

// ---- Get started --------------------------------------------------------------

export interface SetupStep {
  key: 'logo' | 'course' | 'publish' | 'learners' | 'assign';
  title: string;
  detail: string;
  action: string;
  route: string;
  done: boolean;
}

export function setupSteps(s: SetupPayload): SetupStep[] {
  return [
    { key: 'logo', title: 'Add your logo', detail: certificatesShown() ? 'Your logo goes on every certificate.' : 'A PNG or SVG file, under Branding.', action: 'Open settings', route: '/settings', done: s.logo_set },
    { key: 'course', title: 'Create a course', detail: 'Add lessons: video, PDF, quiz and more.', action: 'Create course', route: '/courses', done: s.courses > 0 },
    { key: 'publish', title: 'Publish it', detail: 'Only published courses can be assigned.', action: 'Open courses', route: '/courses', done: s.published > 0 },
    { key: 'learners', title: 'Add learners', detail: 'Invite by email. They get a sign-in link.', action: 'Invite users', route: '/users/invite', done: s.learners > 0 },
    // OP158: assigning lives in each course (Enrolments tab); '/enrolments' was a Coming soon page.
    { key: 'assign', title: 'Assign a course', detail: 'Open a published course, then Enrolments › Assign learners. A due date is optional.', action: 'Open courses', route: '/courses', done: s.assigned > 0 },
  ];
}

/** Show the card while a step is open and nobody hid it. */
export function showSetup(s: SetupPayload | null | undefined): boolean {
  return !!s && !s.hidden && setupSteps(s).some((x) => !x.done);
}

// ---- Waiting for you ---------------------------------------------------------

const WAITING_TEXT: Record<WaitingType, { title: (n: number) => string; detail: string }> = {
  learners_overdue: { title: (n) => `${plural(n, 'learner')} past their due date`, detail: 'Active courses where the due date has passed' },
  invites_pending: { title: (n) => `${plural(n, 'invite')} not accepted`, detail: 'Sent 7 or more days ago' },
  drafts_stale: { title: (n) => `${plural(n, 'course')} still in draft`, detail: 'Not changed for 14 days or more' },
  certificates_expiring: { title: (n) => `${plural(n, 'certificate')} expiring soon`, detail: 'Within the next 30 days' },
  storage_quota_warning: { title: (n) => `Storage ${n}% used`, detail: 'Upgrade your plan before uploads stop' },
};

export function waitingTitle(r: WaitingRow): string {
  return WAITING_TEXT[r.type].title(r.count);
}
export function waitingDetail(r: WaitingRow): string {
  return WAITING_TEXT[r.type].detail;
}

export type AgeTone = 'grey' | 'amber' | 'red' | 'none';

/** The oldest item's badge: grey under 3 days, amber from 3, red from 7. Certificates count down instead. */
export function waitingAge(r: WaitingRow, now: Date): { text: string; tone: AgeTone } {
  if (!r.oldest_at) return { text: '', tone: 'none' };
  if (r.type === 'certificates_expiring') {
    const d = daysUntil(r.oldest_at, now);
    return { text: d === 0 ? 'First one today' : `First in ${plural(d, 'day')}`, tone: d <= 7 ? 'amber' : 'grey' };
  }
  const d = daysSince(r.oldest_at, now);
  const tone: AgeTone = d >= 7 ? 'red' : d >= 3 ? 'amber' : 'grey';
  const lead = r.type === 'learners_overdue' ? 'Overdue' : r.type === 'drafts_stale' ? 'Draft' : 'Waiting';
  return { text: `${lead} ${plural(d, 'day')}`, tone };
}

/** How many rows wait (the header line). */
export function headerLine(s: DashboardSummary): { lead: string; rest: string; calm: boolean } {
  const n = (s.waiting ?? []).length;
  if (n === 0) return { lead: 'All clear.', rest: 'Nothing needs you right now.', calm: true };
  return { lead: n === 1 ? '1 thing' : `${n} things`, rest: `need${n === 1 ? 's' : ''} you in ${s.tenant_display_name} today.`, calm: false };
}

// ---- Key numbers ---------------------------------------------------------------

/** The trend in words: "↑ 5 more (+12%)", "↓ 3 fewer (−12%)", "→ No change". */
export function kpiTrend(k: KpiValue): { text: string; tone: 'up' | 'down' | 'flat' } {
  const diff = k.value - k.previous_value;
  if (diff === 0) return { text: '→ No change from last month', tone: 'flat' };
  const pct = k.previous_value === 0 ? '' : ` (${diff > 0 ? '+' : '−'}${Math.abs(Math.round(k.delta_percent))}%)`;
  const good = k.is_favourable ? diff > 0 : diff < 0;
  return { text: `${diff > 0 ? '↑' : '↓'} ${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'}${pct}`, tone: good ? 'up' : 'down' };
}

export function onTimeTrend(r: OnTimeRate): { text: string; tone: 'up' | 'down' | 'flat' } {
  if (r.value == null) return { text: 'Shows when a course falls due', tone: 'flat' };
  if (r.previous_value == null) return { text: `${plural(r.due_count, 'course')} due so far`, tone: 'flat' };
  const d = r.value - r.previous_value;
  if (d === 0) return { text: '→ Same as last month', tone: 'flat' };
  return { text: `${d > 0 ? '↑' : '↓'} ${plural(Math.abs(d), 'point')} vs last month`, tone: d > 0 ? 'up' : 'down' };
}

// ---- Plan and usage (not on the page until Phase 1.5, LF85; kept with its tests) ------

export function planHeadline(p: PlanPayload, now: Date): { title: string; sub: string; tone: 'info' | 'amber' | 'red' } {
  if (p.state === 'trial' && p.trial_ends_at) {
    const d = daysUntil(p.trial_ends_at, now);
    return { title: d === 0 ? 'Trial ends today' : `Trial ends in ${plural(d, 'day')}`, sub: dateLabel(p.trial_ends_at), tone: d <= 3 ? 'red' : 'amber' };
  }
  if (p.state === 'grace' && p.grace_ends_at) {
    const d = daysUntil(p.grace_ends_at, now);
    return { title: 'Payment due', sub: `Access pauses in ${plural(d, 'day')}`, tone: 'red' };
  }
  if (p.state === 'paused' || p.state === 'suspended') return { title: 'Workspace paused', sub: 'Learners cannot sign in', tone: 'red' };
  return { title: p.plan_name ? `${p.plan_name} plan` : 'Plan active', sub: 'Billing details are in your account', tone: 'info' };
}

/** Share used 0..100, null without a limit. */
export function usagePct(used: number, max: number | null): number | null {
  if (!max) return null;
  return Math.min(100, Math.round((used / max) * 100));
}
export function usageTone(pct: number | null): 'ok' | 'amber' | 'red' {
  return pct == null ? 'ok' : pct >= 95 ? 'red' : pct >= 80 ? 'amber' : 'ok';
}
/** Storage in words: MB under 1 GB ("35 MB"), else GB with one decimal under 10 ("6.1 GB"). */
export function size(bytes: number): string {
  const v = bytes / 1024 ** 3;
  if (v < 1) return `${Math.round(bytes / 1024 ** 2)} MB`;
  return v >= 10 ? `${Math.round(v)} GB` : `${Math.round(v * 10) / 10} GB`;
}

// ---- New joiners ---------------------------------------------------------------

export const JOINER_LABEL: Record<JoinerStatus, { text: string; tone: 'red' | 'amber' | 'green' | 'grey' }> = {
  behind: { text: 'Behind', tone: 'red' },
  not_started: { text: 'Not started', tone: 'amber' },
  no_courses: { text: 'No courses yet', tone: 'amber' },
  on_track: { text: 'On track', tone: 'green' },
  just_joined: { text: 'Just joined', tone: 'grey' },
};

export function joinedLabel(isoDate: string, now: Date): string {
  const d = daysSince(`${isoDate}T00:00:00`, now);
  return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;
}

// ---- shared ------------------------------------------------------------------

export function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export function weekLabel(weekStart: string): string {
  return new Date(`${weekStart}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
/** Width in % of a part, against a total; 0 when the total is 0. */
export function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

// ---- "How these numbers work" panel (OP111, user 2026-11-25) ----------------------------
// One place for all dashboard help: the "?" on each tile was removed and its text lives here.
// Light, friendly wording (user: "fun to read, not boring"); each section has its own colour.
export interface HelpItem { label?: string; icon?: string; text: string }
export interface HelpSection { key: string; title: string; icon: string; tone: 'blue' | 'green' | 'purple' | 'amber' | 'teal'; intro?: string; items: HelpItem[]; outro?: string }

const HELP_SECTIONS: readonly HelpSection[] = [
  {
    key: 'kpis', title: 'Key numbers', icon: 'pi-chart-bar', tone: 'blue',
    intro: 'This month so far, side by side with the same days of last month. A fair fight.',
    items: [
      { label: 'People who signed in', icon: 'pi-sign-in', text: 'Everyone who dropped by this month. Admins too, so yes, you count.' },
      { label: 'Active courses', icon: 'pi-book', text: 'Published and live. Drafts and archived courses sit this one out.' },
      { label: 'Completions', icon: 'pi-check-circle', text: 'Courses finished this month by all your learners. Every one is a small win.' },
      { label: 'Certificates', icon: 'pi-verified', text: 'Certificates issued this month. Revoked ones do not make the cut.' },
    ],
  },
  {
    key: 'pace', title: 'On time and hours', icon: 'pi-stopwatch', tone: 'green',
    items: [
      { label: 'On-time rate', icon: 'pi-clock', text: 'Of the courses that fell due this month, the share finished on or before the due date. Higher is happier.' },
      { label: 'Learning hours', icon: 'pi-hourglass', text: 'All the time learners have spent with a lesson open, since day one. No monthly split yet.' },
    ],
  },
  {
    key: 'charts', title: 'Charts', icon: 'pi-chart-line', tone: 'purple',
    items: [
      { label: 'Learning trend', icon: 'pi-chart-line', text: 'New enrolments and finished courses, week by week. The dotted end is the week still running.' },
      { label: 'Busiest courses', icon: 'pi-star', text: 'Published courses with the most enrolments this month, split into done, in progress, not started and overdue.' },
    ],
  },
  {
    key: 'waiting', title: 'Waiting for you', icon: 'pi-bell', tone: 'amber',
    intro: 'Your little to-do list. Things show up here when:',
    items: [
      { text: 'A learner is past a due date on an active course' },
      { text: 'An invite is still not accepted after 7 days' },
      { text: 'A draft course has not been touched for 14 days' },
      { text: 'A certificate expires in the next 30 days' },
      { text: 'Storage reaches 80% or more' },
    ],
    outro: 'Clear them all and it simply says "All clear". Nice feeling.',
  },
  {
    key: 'people', title: 'Departments and new joiners', icon: 'pi-users', tone: 'teal',
    items: [
      { label: 'Progress by department', icon: 'pi-sitemap', text: 'Uses the department on each person. No department set? They show under "No department".' },
      { label: 'New joiners', icon: 'pi-user-plus', text: 'Uses the joining date on each person. No joining date means no listing, so keep profiles filled in.' },
    ],
  },
];

/** The help panel's sections. SW56: without the lines on certificates while those are not shown. */
export function helpSections(): readonly HelpSection[] {
  if (certificatesShown()) return HELP_SECTIONS;
  return HELP_SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => !/certificate/i.test(i.text)) }));
}
