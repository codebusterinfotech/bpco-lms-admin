// src/app/core/api/my-team.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PAGE_MAX, allPages, dataPage } from './all-pages';

export interface TeamDashboard {
  team_size: number;
  avg_completion_percent: number;
  overdue_learner_count: number;
  due_next_7_days_count: number;
  recently_completed_14d_count: number;
  recently_completed: { user_id: string; user_name: string; course_title: string; completed_at: string | null }[];
  overdue_learners: { user_id: string; user_name: string; course_title: string; days_overdue: number; progress_percent: number }[];
  scope: string;
  computed_at: string;
}

export interface RosterRow {
  user_id: string;
  user_name: string;
  learner_email?: string | null;
  designation: string | null;
  department_name: string | null;
  active_enrolments: number;
  completed_courses: number;
  overdue_enrolments: number;
  avg_progress_percent: number;
  last_activity_at: string | null;
}
export interface RosterPage {
  data: RosterRow[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
  scope: string;
}

export interface EnrolCourse {
  course_id: string; title: string; category_name: string | null; cover_url: string | null;
  module_count: number | null; lesson_count: number | null; default_duration_hours: number | null;
  /** OP194: the course's Default due date in days (null = none). */
  default_due_date_offset_days?: number | null;
}
export interface DirectReport {
  user_id: string; user_name: string; email: string; designation: string | null; avatar_url: string | null;
  department_name?: string | null;
  enrolment_status?: 'enrolled' | 'completed' | null;
}
export interface EnrolPreview {
  preview: { created: number; updated_due_date: number; skipped_duplicate: number; skipped_ended: number; skipped_deactivated_user: number; intent_count: number };
  sample_conflicts: { user_id: string; user_name: string | null; reason: string }[];
  resolved_target_size: number;
  warnings?: { code: string; message: string }[];
}
export interface EnrolOutcome {
  user_id: string; user_name: string | null; outcome: 'created' | 'updated_due_date' | 'skipped_duplicate' | 'skipped_ended' | 'skipped_inactive';
  enrolment_id: string | null; due_date: string | null;
}
export interface EnrolResult {
  summary: { created: number; updated_due_date: number; skipped_duplicate: number; skipped_ended: number; skipped_deactivated_user: number; intent_count: number };
  created_enrolment_ids: string[];
  outcomes: EnrolOutcome[];
}

/** M5 §6/§7 — manager dashboard, team roster, enrol wizard (scope: direct reports). */
@Injectable({ providedIn: 'root' })
export class MyTeamApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  dashboard(): Promise<TeamDashboard> {
    return firstValueFrom(this.http.get<TeamDashboard>(`${this.base}/my-team/dashboard`));
  }

  roster(query: Record<string, unknown> = {}): Promise<RosterPage> {
    return firstValueFrom(this.http.get<RosterPage>(`${this.base}/my-team`, { params: this.params(query) }));
  }

  /** OP162: the whole roster (the API sends at most 100 a page). */
  rosterAll(query: Record<string, unknown> = {}): Promise<RosterPage['data']> {
    return allPages((page) => this.roster({ ...query, page, page_size: PAGE_MAX }).then(dataPage));
  }

  // ---- enrol wizard ----
  enrolCourses(query: Record<string, unknown> = {}): Promise<{ data: EnrolCourse[]; pagination: { total: number } }> {
    return firstValueFrom(this.http.get<{ data: EnrolCourse[]; pagination: { total: number } }>(`${this.base}/enrol/courses`, { params: this.params(query) }));
  }
  directReports(query: Record<string, unknown> = {}): Promise<{ data: DirectReport[]; pagination: { total: number } }> {
    return firstValueFrom(this.http.get<{ data: DirectReport[]; pagination: { total: number } }>(`${this.base}/my-team/direct-reports`, { params: this.params(query) }));
  }
  /** OP162: every course the manager may enrol into (the API sends at most 100 a page). */
  enrolCoursesAll(query: Record<string, unknown> = {}): Promise<EnrolCourse[]> {
    return allPages((page) => this.enrolCourses({ ...query, page, page_size: PAGE_MAX }).then(dataPage));
  }
  /** OP162: every direct report (the API sends at most 100 a page). */
  directReportsAll(query: Record<string, unknown> = {}): Promise<DirectReport[]> {
    return allPages((page) => this.directReports({ ...query, page, page_size: PAGE_MAX }).then(dataPage));
  }
  enrolTeamDryRun(body: Record<string, unknown>): Promise<EnrolPreview> {
    return firstValueFrom(this.http.post<EnrolPreview>(`${this.base}/enrol/team/dry-run`, body));
  }
  enrolTeam(body: Record<string, unknown>, idempotencyKey: string): Promise<EnrolResult> {
    return firstValueFrom(this.http.post<EnrolResult>(`${this.base}/enrol/team`, body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    }));
  }

  private params(query: Record<string, unknown>): HttpParams {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return params;
  }
}
