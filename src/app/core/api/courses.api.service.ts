// src/app/core/api/courses.api.service.ts
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { SKIP_ERROR_TOAST } from './error.interceptor';
import { OwnMessage, ownMessageContext } from './skip-error-toast';
import { PAGE_MAX } from './all-pages';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CategoryDto,
  CollaboratorsResponse,
  AudienceHistoryItem,
  CourseDetail,
  CourseListItem,
  CourseListQuery,
  CreateCoursePayload,
  CursorPage,
  DeletedCoursesResponse,
  DestructiveImpact,
  PreviewTree,
  PublishReadiness,
  UpdateCoursePayload,
} from './course.types';

export interface PublishResult { id: string; status: string; published_at: string; warnings: PublishReadiness['warnings'] }

/**
 * Module 3 course-authoring endpoints (admin). Routes live under /admin/courses
 * and /admin/categories on the backend.
 */
@Injectable({ providedIn: 'root' })
export class CoursesApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/courses`;
  private readonly categoriesBase = `${environment.apiBaseUrl}/admin/categories`;

  list(query: CourseListQuery = {}): Promise<CursorPage<CourseListItem>> {
    let params = new HttpParams();
    if (query.status) params = params.set('status', query.status);
    if (query.category_id) params = params.set('category_id', query.category_id);
    if (query.owner_id) params = params.set('owner_id', query.owner_id);
    if (query.sort) params = params.set('sort', query.sort);
    if (query.limit != null) params = params.set('limit', String(query.limit));
    if (query.cursor) params = params.set('cursor', query.cursor);
    return firstValueFrom(
      this.http.get<CursorPage<CourseListItem>>(this.base, { params }),
    );
  }

  /**
   * OP162: every course that matches, for pickers, filters and the Courses list. The API sends at
   * most 100 a page, so this follows the cursor to the end.
   */
  async listAll(query: Omit<CourseListQuery, 'limit' | 'cursor'> = {}): Promise<CourseListItem[]> {
    const all: CourseListItem[] = [];
    const seen = new Set<string>();
    let cursor: string | undefined;
    do {
      const res = await this.list({ ...query, limit: PAGE_MAX, cursor });
      all.push(...res.items);
      const next = res.page.has_more ? res.page.next_cursor : null;
      cursor = next && !seen.has(next) ? next : undefined; // a repeated cursor would never end
      if (next) seen.add(next);
    } while (cursor);
    return all;
  }

  get(id: string): Promise<CourseDetail> {
    return firstValueFrom(this.http.get<CourseDetail>(`${this.base}/${id}`));
  }

  /** SW62: who changed the Audience ticks and when, and who got or lost the course by it. */
  audienceHistory(id: string): Promise<{ items: AudienceHistoryItem[] }> {
    return firstValueFrom(this.http.get<{ items: AudienceHistoryItem[] }>(`${this.base}/${id}/audience-history`));
  }

  /** Module/lesson tree for the builder (GET /admin/courses/{id}/tree). */
  tree(id: string): Promise<PreviewTree> {
    return firstValueFrom(this.http.get<PreviewTree>(`${this.base}/${id}/tree`));
  }

  create(payload: CreateCoursePayload): Promise<CourseDetail> {
    return firstValueFrom(this.http.post<CourseDetail>(this.base, payload));
  }

  update(id: string, payload: UpdateCoursePayload, opts: OwnMessage = {}): Promise<CourseDetail> {
    return firstValueFrom(this.http.patch<CourseDetail>(`${this.base}/${id}`, payload, { context: ownMessageContext(opts) }));
  }

  /** Persist a manual course order (drag-to-reorder). */
  reorder(order: string[]): Promise<{ ok: boolean }> {
    return firstValueFrom(this.http.patch<{ ok: boolean }>(`${this.base}/reorder`, { order }));
  }

  archive(id: string, reason?: string): Promise<CourseDetail> {
    return firstValueFrom(
      this.http.post<CourseDetail>(`${this.base}/${id}/archive`, reason ? { reason } : {}),
    );
  }

  /** OP189: Published again, or Draft if it was never published. */
  unarchive(id: string): Promise<CourseDetail> {
    return firstValueFrom(this.http.post<CourseDetail>(`${this.base}/${id}/unarchive`, {}));
  }

  /**
   * LF35: delete a course. `confirm=delete` is what the admin typed (the API checks it too);
   * `force` is the "I understand" tick when learners are enrolled. The delete window shows its
   * own error, so no global toast.
   */
  deleteCourse(id: string, force: boolean): Promise<void> {
    let params = new HttpParams().set('confirm', 'delete');
    if (force) params = params.set('force', 'true');
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/${id}`, { params, context: new HttpContext().set(SKIP_ERROR_TOAST, true) }),
    );
  }

  /** LF35: deleted courses for the read-only Deleted tab (admins only). */
  listDeleted(): Promise<DeletedCoursesResponse> {
    return firstValueFrom(this.http.get<DeletedCoursesResponse>(`${this.base}/deleted`));
  }

  publishReadiness(id: string): Promise<PublishReadiness> {
    return firstValueFrom(
      this.http.get<PublishReadiness>(`${this.base}/${id}/publish-readiness`),
    );
  }

  publish(id: string, opts: OwnMessage = {}): Promise<PublishResult> {
    return firstValueFrom(this.http.post<PublishResult>(`${this.base}/${id}/publish`, {}, { context: ownMessageContext(opts) }));
  }

  reassignOwner(id: string, ownerId: string): Promise<CourseDetail> {
    return firstValueFrom(
      this.http.patch<CourseDetail>(`${this.base}/${id}/owner`, { owner_id: ownerId }),
    );
  }

  destructiveImpact(
    id: string,
    action: string,
    targetId: string,
  ): Promise<DestructiveImpact> {
    return firstValueFrom(
      this.http.post<DestructiveImpact>(`${this.base}/${id}/destructive-impact`, {
        action,
        target_id: targetId,
      }),
    );
  }

  // ---- collaborators ----
  listCollaborators(id: string): Promise<CollaboratorsResponse> {
    return firstValueFrom(
      this.http.get<CollaboratorsResponse>(`${this.base}/${id}/collaborators`),
    );
  }
  addCollaborator(id: string, userId: string): Promise<unknown> {
    return firstValueFrom(
      this.http.post(`${this.base}/${id}/collaborators`, { user_id: userId }),
    );
  }
  removeCollaborator(id: string, userId: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/${id}/collaborators/${userId}`),
    );
  }

  // ---- categories ----
  listCategories(): Promise<{ items: CategoryDto[] }> {
    return firstValueFrom(this.http.get<{ items: CategoryDto[] }>(this.categoriesBase));
  }
}
