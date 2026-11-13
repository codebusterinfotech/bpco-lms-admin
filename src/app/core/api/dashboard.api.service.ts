// src/app/core/api/dashboard.api.service.ts
// M6.5 Admin Dashboard client. Consumes the two aggregation endpoints
// (backend api-spec §1/§2). Read-only; the only mutation is cache-bust refresh.
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export type KpiDirection = 'up' | 'down' | 'flat';
export interface KpiValue {
  value: number;
  previous_value: number;
  delta_percent: number;
  direction: KpiDirection;
  is_favourable: boolean;
}
export interface KpisPayload {
  learners_active_this_month: KpiValue;
  active_courses: KpiValue;
  course_completions_this_month: KpiValue;
  certificates_issued_this_month: KpiValue;
}
export interface TrendPoint {
  week_start: string;
  value: number;
}
export interface TrendChartPayload {
  title: string;
  period: string;
  unit: string;
  /** Enrolments per week. */
  points: TrendPoint[];
  /** LF49: courses finished per week (missing in a summary cached before LF49). */
  completion_points?: TrendPoint[];
}
export type ActivityType =
  | 'enrolment_created'
  | 'course_completed'
  | 'certificate_issued'
  | 'quiz_passed'
  | 'quiz_failed';
export interface ActivityEvent {
  id: string;
  type: ActivityType;
  occurred_at: string;
  actor_display_name: string;
  subject_title: string;
  reference_id: string | null;
}
export interface TopCourse {
  course_id: string;
  title: string;
  enrolment_count_this_month: number;
  completion_rate_this_month: number | null;
  /** LF49: this month's enrolments in four parts, no overlap. */
  done?: number;
  in_progress?: number;
  not_started?: number;
  overdue?: number;
}
export type AlertType = 'storage_quota_warning' | 'certificates_expiring' | 'learners_at_risk';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export interface DashboardAlert {
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  detail: string;
  action_label: string;
  /** LF24: 'route' = an admin page (action_route); 'billing' = the customer portal (action_route is null). */
  action_kind?: 'route' | 'billing';
  action_route: string | null;
}
export interface DashboardWarning {
  widget: string;
  reason: string;
}

// ---- LF49 ----------------------------------------------------------------
export interface SetupPayload {
  logo_set: boolean;
  courses: number;
  published: number;
  learners: number;
  assigned: number;
  hidden: boolean;
}
export type WaitingType =
  | 'learners_overdue'
  | 'invites_pending'
  | 'drafts_stale'
  | 'certificates_expiring'
  | 'storage_quota_warning';
export interface WaitingRow {
  type: WaitingType;
  severity: AlertSeverity;
  count: number;
  oldest_at: string | null;
  ratio?: number;
  action_label: string;
  action_kind: 'route' | 'billing';
  action_route: string | null;
}
export interface OnTimeRate {
  value: number | null;
  previous_value: number | null;
  due_count: number;
}
export interface DepartmentProgress {
  department_id: string | null;
  name: string | null;
  done: number;
  in_progress: number;
  not_started: number;
  overdue: number;
}
export type PlanState = 'trial' | 'active' | 'grace' | 'paused' | 'suspended';
export interface PlanPayload {
  plan_name: string | null;
  state: PlanState;
  trial_ends_at: string | null;
  grace_ends_at: string | null;
  users_used: number;
  users_max: number | null;
  storage_used_bytes: number;
  storage_max_bytes: number | null;
}
export type JoinerStatus = 'behind' | 'not_started' | 'no_courses' | 'on_track' | 'just_joined';
export interface NewJoiner {
  user_id: string;
  name: string;
  department: string | null;
  joining_date: string;
  assigned: number;
  completed: number;
  status: JoinerStatus;
  remind_enrolment_id: string | null;
}
export interface NewJoinersPayload {
  total: number;
  items: NewJoiner[];
}
export interface DueWeek {
  week_start: string;
  due: number;
  done: number;
}
export interface DashboardSummary {
  tenant_id: string;
  tenant_display_name: string;
  generated_at: string;
  cache_hit: boolean;
  kpis: KpisPayload | null;
  trend_chart: TrendChartPayload | null;
  activity_feed: ActivityEvent[] | null;
  top_courses: TopCourse[] | null;
  alerts: DashboardAlert[] | null;
  // LF49 parts: optional because a summary cached before LF49 (up to 5 minutes) has none.
  setup?: SetupPayload | null;
  waiting?: WaitingRow[] | null;
  on_time_rate?: OnTimeRate | null;
  learning_hours_total?: number | null;
  departments?: DepartmentProgress[] | null;
  plan?: PlanPayload | null;
  new_joiners?: NewJoinersPayload | null;
  due_ahead?: DueWeek[] | null;
  warnings: DashboardWarning[];
}

/** M6.5 §1/§2 — dashboard aggregation + cache-bust refresh. */
@Injectable({ providedIn: 'root' })
export class DashboardApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/dashboard`;

  getSummary(): Promise<DashboardSummary> {
    return firstValueFrom(this.http.get<DashboardSummary>(`${this.base}/summary`));
  }

  /** Busts the server cache; 204 on success, 429 when rate-limited. */
  refresh(): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.base}/refresh`, {}));
  }

  /** LF49: hide the Get started card for the whole workspace (204). */
  hideSetup(): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${this.base}/setup/hide`, {}));
  }
}
