// src/app/core/api/quiz-analytics.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagination } from './enrolments.api.service';
import { PAGE_MAX, allPages, dataPage } from './all-pages';

export interface QuizAnalyticsRow {
  quiz_id: string;
  lesson_id: string | null;
  lesson_title: string | null;
  question_count: number;
  total_points: number;
  attempt_count: number;
  avg_score_percent: number | null;
  pass_rate_percent: number | null;
  most_missed_question: { id: string; question_text: string; incorrect_rate_percent: number } | null;
  cached_stats_last_recomputed_at: string | null;
}

/** Course Analytics tab (LF16): trend for a range and where every enrolment stands today. */
export type ProgressRange = '7' | '30' | '90' | 'all';
export interface ProgressPoint { bucket_start: string; enrolled: number; completed: number }
export interface CompletionMix { completed: number; in_progress: number; not_started: number; overdue: number; ended: number }
export interface ProgressAnalytics {
  range: ProgressRange;
  granularity: 'day' | 'week' | 'month';
  trend: ProgressPoint[];
  mix: CompletionMix;
  generated_at: string;
}

export interface QuizAttemptRow {
  id: string;
  user: { id: string; name: string; email: string };
  attempt_number: number;
  status: string;
  started_at: string | null;
  submitted_at: string | null;
  time_spent_seconds: number | null;
  score_percent: number | null;
  passed: boolean | null;
  earned_points: number;
  total_points: number;
}

export interface AttemptAnswerOption {
  id: string;
  option_text: string;
  is_correct: boolean;
  selected: boolean;
}

export interface AttemptAnswer {
  question_id: string;
  question_text: string;
  question_type: string;
  selected_option_ids: string[];
  correct_option_ids: string[];
  options: AttemptAnswerOption[];
  is_correct: boolean;
  points_earned: number;
  points_possible: number;
  explanation: string | null;
}

export interface AttemptDetail {
  attempt: {
    id: string;
    quiz: { id: string; title: string };
    user: { id: string; name: string };
    attempt_number: number;
    status: string;
    started_at: string | null;
    submitted_at: string | null;
    time_spent_seconds: number | null;
    score_percent: number | null;
    passed: boolean | null;
    pass_mark_percent: number;
    earned_points: number;
    total_points: number;
  };
  answers: AttemptAnswer[];
}

export interface AttemptQuery {
  passed?: boolean;
  user_id?: string;
  sort_by?: 'submitted_at' | 'score_percent' | 'time_spent_seconds';
  sort_dir?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

/** M4 admin quiz analytics + attempt inspection (routes under /admin). */
@Injectable({ providedIn: 'root' })
export class QuizAnalyticsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  progressAnalytics(courseId: string, range: ProgressRange): Promise<ProgressAnalytics> {
    return firstValueFrom(
      this.http.get<ProgressAnalytics>(`${this.base}/courses/${courseId}/progress-analytics`, { params: { range } }),
    );
  }

  courseAnalytics(courseId: string): Promise<{ data: QuizAnalyticsRow[] }> {
    return firstValueFrom(this.http.get<{ data: QuizAnalyticsRow[] }>(`${this.base}/courses/${courseId}/quiz-analytics`));
  }

  quizAttempts(quizId: string, q: AttemptQuery = {}): Promise<{ data: QuizAttemptRow[]; pagination: Pagination }> {
    let params = new HttpParams();
    if (q.passed != null) params = params.set('passed', String(q.passed));
    if (q.user_id) params = params.set('user_id', q.user_id);
    if (q.sort_by) params = params.set('sort_by', q.sort_by);
    if (q.sort_dir) params = params.set('sort_dir', q.sort_dir);
    if (q.page != null) params = params.set('page', String(q.page));
    if (q.page_size != null) params = params.set('page_size', String(q.page_size));
    return firstValueFrom(this.http.get<{ data: QuizAttemptRow[]; pagination: Pagination }>(`${this.base}/quizzes/${quizId}/attempts`, { params }));
  }

  /** OP162: every submitted attempt of a quiz (the API sends at most 100 a page). */
  quizAttemptsAll(quizId: string, q: Omit<AttemptQuery, 'page' | 'page_size'> = {}): Promise<QuizAttemptRow[]> {
    return allPages((page) => this.quizAttempts(quizId, { ...q, page, page_size: PAGE_MAX }).then(dataPage));
  }

  attemptDetail(attemptId: string): Promise<AttemptDetail> {
    return firstValueFrom(this.http.get<AttemptDetail>(`${this.base}/attempts/${attemptId}`));
  }
}
