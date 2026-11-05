// src/app/core/api/lessons.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CompletionCriteria,
  LessonContentType,
  LessonDto,
} from './course.types';

export interface CreateLessonPayload {
  title: string;
  description?: string | null;
  content_type: LessonContentType;
  sort_order?: number;
  is_required?: boolean;
  estimated_duration_minutes?: number | null;
  completion_criteria?: CompletionCriteria;
}
export type UpdateLessonPayload = Partial<{
  title: string;
  description: string | null;
  is_required: boolean;
  estimated_duration_minutes: number | null;
  completion_criteria: CompletionCriteria;
  /** LF4: unlock day in a scheduled course (per lesson). */
  unlock_offset_days: number | null;
  unlock_absolute_at: string | null;
}>;

/** Module 3 lesson endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class LessonsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  create(moduleId: string, payload: CreateLessonPayload): Promise<LessonDto> {
    return firstValueFrom(
      this.http.post<LessonDto>(`${this.base}/modules/${moduleId}/lessons`, payload),
    );
  }
  get(lessonId: string): Promise<LessonDto> {
    return firstValueFrom(this.http.get<LessonDto>(`${this.base}/lessons/${lessonId}`));
  }
  update(lessonId: string, payload: UpdateLessonPayload): Promise<LessonDto> {
    return firstValueFrom(this.http.patch<LessonDto>(`${this.base}/lessons/${lessonId}`, payload));
  }
  /**
   * force=true asks the API to delete even when learners have progress on the
   * lesson (erasing it). Honoured only when the tenant master setting
   * allow_lesson_delete_with_progress is on — otherwise the API still 409s.
   */
  remove(lessonId: string, force = false): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/lessons/${lessonId}`, { params: force ? { force: 'true' } : {} }),
    );
  }
  reorder(moduleId: string, lessonIds: string[]): Promise<LessonDto[]> {
    return firstValueFrom(
      this.http.patch<LessonDto[]>(`${this.base}/modules/${moduleId}/lessons/reorder`, {
        lesson_ids: lessonIds,
      }),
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
