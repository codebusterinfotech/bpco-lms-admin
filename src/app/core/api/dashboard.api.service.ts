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
  points: TrendPoint[];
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
}
