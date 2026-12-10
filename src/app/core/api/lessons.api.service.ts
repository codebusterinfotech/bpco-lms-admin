// src/app/core/api/lessons.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LessonContentType,
  LessonDto,
} from './course.types';
import { OwnMessage, ownMessageContext } from './skip-error-toast';

export interface CreateLessonPayload {
  title: string;
  description?: string | null;
  content_type: LessonContentType;
  sort_order?: number;
  is_required?: boolean;
  estimated_duration_minutes?: number | null;
}
export type UpdateLessonPayload = Partial<{
  title: string;
  description: string | null;
  is_required: boolean;
  estimated_duration_minutes: number | null;
  /** OP164: the Completion switch Off (not for quizzes). */
  complete_on_open: boolean;
  /** LF4: unlock day in a scheduled course (per lesson). */
  unlock_offset_days: number | null;
  unlock_date: string | null;
}>;

/** Module 3 lesson endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class LessonsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  create(moduleId: string, payload: CreateLessonPayload, opts: OwnMessage = {}): Promise<LessonDto> {
    return firstValueFrom(
      this.http.post<LessonDto>(`${this.base}/modules/${moduleId}/lessons`, payload, { context: ownMessageContext(opts) }),
    );
  }
  get(lessonId: string, opts: OwnMessage = {}): Promise<LessonDto> {
    return firstValueFrom(this.http.get<LessonDto>(`${this.base}/lessons/${lessonId}`, { context: ownMessageContext(opts) }));
  }
  update(lessonId: string, payload: UpdateLessonPayload, opts: OwnMessage = {}): Promise<LessonDto> {
    return firstValueFrom(this.http.patch<LessonDto>(`${this.base}/lessons/${lessonId}`, payload, { context: ownMessageContext(opts) }));
  }
  /**
   * force=true asks the API to delete even when learners have progress on the
   * lesson (erasing it). Honoured only when the tenant master setting
   * allow_lesson_delete_with_progress is on — otherwise the API still 409s.
   */
  remove(lessonId: string, force = false, opts: OwnMessage = {}): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/lessons/${lessonId}`, { params: force ? { force: 'true' } : {}, context: ownMessageContext(opts) }),
    );
  }
  reorder(moduleId: string, lessonIds: string[], opts: OwnMessage = {}): Promise<LessonDto[]> {
    return firstValueFrom(
      this.http.patch<LessonDto[]>(`${this.base}/modules/${moduleId}/lessons/reorder`, {
        lesson_ids: lessonIds,
      }, { context: ownMessageContext(opts) }),
    );
  }
  move(lessonId: string, targetModuleId: string, sortOrder?: number): Promise<LessonDto> {
    return firstValueFrom(
      this.http.patch<LessonDto>(`${this.base}/lessons/${lessonId}/move`, {
        target_module_id: targetModuleId,
        sort_order: sortOrder,
      }),
    );
  }
}
