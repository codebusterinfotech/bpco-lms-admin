// src/app/core/api/enrolments.api.service.ts
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export type EnrolmentStatus = 'active' | 'completed' | 'expired' | 'cancelled';
export type EnrolmentSource = 'individual' | 'department' | 'cohort' | 'auto_renew' | 'manager' | 'self' | 'audience';
export type DueDateMode = 'relative' | 'absolute' | 'course_default' | 'none';

export interface EnrolmentRef {
  id: string;
  name: string;
}

export interface EnrolmentUser {
  id: string;
  name: string;
  email: string;
  designation: string | null;
  department: EnrolmentRef | null;
  is_active: boolean;
}

export interface EnrolmentListItem {
  id: string;
  user: EnrolmentUser;
  source_type: EnrolmentSource;
  source: EnrolmentRef | null;
  enrolled_by: EnrolmentRef | null;
  enrolled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  expires_at: string | null;
  due_date: string | null;
  is_overdue: boolean;
  status: EnrolmentStatus;
  progress_percent: number;
  lessons_completed_count: number;
  total_required_lessons: number;
  last_accessed_at: string | null;
  /** LF17: when "Send reminder" last sent this learner a notice (one per 24 hours). */
  last_reminded_at?: string | null;
}

export interface EnrolmentAggregates {
  total: number;
  by_status: Record<EnrolmentStatus, number>;
  overdue_count: number;
  not_started_count: number;
}

export interface Pagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface EnrolmentListResponse {
  data: EnrolmentListItem[];
  aggregates: EnrolmentAggregates;
  pagination: Pagination;
}

export interface AssignTargets {
  user_ids?: string[];
  department_ids?: string[];
  cohort_ids?: string[];
}

export interface AssignPayload {
  course_id: string;
  targets: AssignTargets;
  due_date_mode: DueDateMode;
  due_date_value?: string | number;
}

export interface AssignSummary {
  created: number;
  updated_due_date: number;
  skipped_duplicate: number;
  /** OP159: their earlier enrolment ended (finished, cancelled, expired); use Re-enrol. */
  skipped_ended: number;
  skipped_deactivated_user: number;
  intent_count: number;
}

export interface DryRunResponse {
  preview: AssignSummary;
  sample_conflicts: { user_id: string; user_name: string | null; user_email: string | null; reason: string; existing_status: string | null; existing_due_date: string | null }[];
  resolved_target_size: number;
  warnings?: { code: string; message: string }[];
}

export interface AssignResponse {
  summary: AssignSummary;
  created_enrolment_ids: string[];
}

export interface EnrolmentDetailLesson {
  id: string;
  title: string;
  content_type: string;
  is_required: boolean;
  position: number;
  status: string;
  completion_method: string | null;
  completed_at: string | null;
  time_spent_seconds: number;
  best_score_percent: number | null;
}
export interface EnrolmentDetailModule {
  id: string;
  title: string;
  position: number;
  status: string;
  lessons_completed: number;
  total_required_lessons: number;
  completed_at: string | null;
  lessons: EnrolmentDetailLesson[];
}
export interface EnrolmentDetailAttempt {
  id: string;
  quiz_id: string;
  lesson_id: string | null;
  lesson_title: string | null;
  attempt_number: number;
  status: string;
  started_at: string | null;
  submitted_at: string | null;
  score_percent: number | null;
  passed: boolean | null;
}
export interface EnrolmentDetail {
  enrolment: EnrolmentListItem;
  /** OP144: the learner's other active enrolment in this course (Re-enrol is refused while it exists); null when none. */
  active_enrolment_id: string | null;
  course: { id: string; title: string; slug: string; drip_mode: string; status: 'draft' | 'published' | 'archived'; validity_period_days: number | null; re_enrolment_policy: string; default_due_date_offset_days: number | null };
  modules: EnrolmentDetailModule[];
  quiz_attempts: EnrolmentDetailAttempt[];
  /** OP160: per quiz in the course, attempts used and whether "Give one more attempt" applies. */
  quizzes: EnrolmentDetailQuiz[];
}

/** OP160 (user 3a): one quiz of the course for this enrolment. */
export interface EnrolmentDetailQuiz {
  quiz_id: string;
  lesson_title: string | null;
  attempts_used: number;
  /** The quiz's own limit; null = no limit. */
  max_attempts: number | null;
  /** Extra attempts an admin gave this learner. */
  extra_attempts: number;
  passed: boolean;
  can_give_attempt: boolean;
}

export interface EnrolmentIntent {
  id: string;
  user: { id: string; name: string };
  source_type: string;
  source: EnrolmentRef | null;
  requested_by: EnrolmentRef | null;
  requested_due_date: string | null;
  resolution: string;
  resulting_enrolment_id: string | null;
  created_at: string;
}

export interface EnrolmentListQuery {
  status?: EnrolmentStatus[];
  source_type?: EnrolmentSource[];
  department_id?: string;
  cohort_id?: string;
  is_overdue?: boolean;
  search?: string;
  sort_by?: 'enrolled_at' | 'due_date' | 'progress_percent' | 'last_accessed_at';
  sort_dir?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

/** M4 admin enrolment-management endpoints (routes under /admin/enrolments). */
@Injectable({ providedIn: 'root' })
export class EnrolmentsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  listForCourse(courseId: string, query: EnrolmentListQuery = {}): Promise<EnrolmentListResponse> {
    let params = new HttpParams();
    for (const s of query.status ?? []) params = params.append('status', s);
    for (const s of query.source_type ?? []) params = params.append('source_type', s);
    if (query.department_id) params = params.set('department_id', query.department_id);
    if (query.cohort_id) params = params.set('cohort_id', query.cohort_id);
    if (query.is_overdue != null) params = params.set('is_overdue', String(query.is_overdue));
    if (query.search) params = params.set('search', query.search);
    if (query.sort_by) params = params.set('sort_by', query.sort_by);
    if (query.sort_dir) params = params.set('sort_dir', query.sort_dir);
    if (query.page != null) params = params.set('page', String(query.page));
    if (query.page_size != null) params = params.set('page_size', String(query.page_size));
    return firstValueFrom(
      this.http.get<EnrolmentListResponse>(`${this.base}/courses/${courseId}/enrolments`, { params }),
    );
  }

  dryRun(payload: AssignPayload): Promise<DryRunResponse> {
    return firstValueFrom(this.http.post<DryRunResponse>(`${this.base}/enrolments/dry-run`, payload));
  }

  assign(payload: AssignPayload, idempotencyKey: string): Promise<AssignResponse> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return firstValueFrom(this.http.post<AssignResponse>(`${this.base}/enrolments`, payload, { headers }));
  }

  /** LF17: in-app "Course reminder" to the learner; refused within 24 hours of the last one. */
  remind(enrolmentId: string): Promise<{ id: string; last_reminded_at: string }> {
    return firstValueFrom(
      this.http.post<{ id: string; last_reminded_at: string }>(`${this.base}/enrolments/${enrolmentId}/remind`, {}),
    );
  }

  /** OP160 (user 3a): one more attempt at a quiz whose attempts are all used; refused 409 `extra_attempt_not_needed` otherwise. */
  giveExtraAttempt(enrolmentId: string, quizId: string): Promise<{ quiz_id: string; extra_attempts: number; max_attempts: number | null }> {
    return firstValueFrom(
      this.http.post<{ quiz_id: string; extra_attempts: number; max_attempts: number | null }>(
        `${this.base}/enrolments/${enrolmentId}/quizzes/${quizId}/extra-attempt`, {},
      ),
    );
  }

  cancel(enrolmentId: string, reason?: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${this.base}/enrolments/${enrolmentId}/cancel`, { reason }));
  }

  detail(enrolmentId: string): Promise<EnrolmentDetail> {
    return firstValueFrom(this.http.get<EnrolmentDetail>(`${this.base}/enrolments/${enrolmentId}`));
  }

  intents(courseId: string, userId?: string, pageSize = 3): Promise<{ data: EnrolmentIntent[] }> {
    let params = new HttpParams().set('page_size', String(pageSize));
    if (userId) params = params.set('requested_by', userId);
    return firstValueFrom(this.http.get<{ data: EnrolmentIntent[] }>(`${this.base}/courses/${courseId}/enrolment-intents`, { params }));
  }

  reEnrol(
    enrolmentId: string,
    body: { due_date_mode: DueDateMode; due_date_value?: string | number; preserve_prior_progress: boolean },
  ): Promise<{ new_enrolment: { id: string }; previous_enrolment_id: string }> {
    return firstValueFrom(
      this.http.post<{ new_enrolment: { id: string }; previous_enrolment_id: string }>(
        `${this.base}/enrolments/${enrolmentId}/re-enrol`, body,
      ),
    );
  }

  updateDueDate(enrolmentId: string, mode: DueDateMode, value?: string | number): Promise<unknown> {
    return firstValueFrom(
      this.http.patch(`${this.base}/enrolments/${enrolmentId}/due-date`, { due_date_mode: mode, due_date_value: value }),
    );
  }

  bulkDueDate(enrolmentIds: string[], mode: DueDateMode, value?: string | number): Promise<{ updated: number; skipped: number }> {
    return firstValueFrom(
      this.http.patch<{ updated: number; skipped: number }>(`${this.base}/enrolments/bulk-due-date`, {
        enrolment_ids: enrolmentIds,
        due_date_mode: mode,
        due_date_value: value,
      }),
    );
  }
}
