// src/app/core/api/users.api.service.ts
import { HttpClient, HttpContext, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_ERROR_TOAST } from './skip-error-toast';
import {
  BulkAction,
  BulkActionResult,
  CreateUserPayload,
  Paginated,
  UpdateUserPayload,
  UserDetailDto,
  UserDto,
  UsersQuery,
  UserTabPage,
  UserEnrolmentRow,
  UserQuizRow,
  UserActivity,
  CreateUserResult,
  ImportUserRow,
  ImportReport,
} from './org.types';

/** Module 2 user-management endpoints (admin). */
@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/users`;
  /** M5 §3 scope-aware user-detail endpoints live under /admin/users (admin + manager). */
  private readonly detailBase = `${environment.apiBaseUrl}/admin/users`;

  list(query: UsersQuery): Promise<Paginated<UserDto>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<Paginated<UserDto>>(this.base, { params }));
  }

  /**
   * OP157 (user 4a): everyone who matches, for pickers. The API sends at most 100 a page, so
   * the pickers used to show only the first 100 people; this reads every page.
   * SW36: only for a role with few people. For everyone use PeopleSearch (shared/people-search.ts).
   */
  async listAll(query: Omit<UsersQuery, 'page' | 'pageSize'>): Promise<UserDto[]> {
    const pageSize = 100;
    const first = await this.list({ ...query, page: 1, pageSize });
    if (first.totalPages <= 1) return first.items;
    const rest = await Promise.all(
      Array.from({ length: first.totalPages - 1 }, (_, i) => this.list({ ...query, page: i + 2, pageSize })),
    );
    return [...first.items, ...rest.flatMap((r) => r.items)];
  }

  /**
   * SW36: the active people who may own or co-edit a course (workspace admins and instructors), by name.
   * Asks for those roles only: a workspace can have many thousands of learners.
   */
  async listAuthors(): Promise<UserDto[]> {
    const lists = await Promise.all(['tenant_admin', 'instructor'].map((role) => this.listAll({ status: 'active', role })));
    const byId = new Map(lists.flat().map((u) => [u.id, u]));
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  get(id: string): Promise<UserDetailDto> {
    return firstValueFrom(this.http.get<UserDetailDto>(`${this.base}/${id}`));
  }

  /** Turn off 2FA for a person who belongs to this workspace only (DEC-24). */
  disableTwoFactor(id: string): Promise<{ disabled: true }> {
    return firstValueFrom(this.http.post<{ disabled: true }>(`${this.base}/${id}/2fa/disable`, {}));
  }

  /** Invite, or set a password now (BP-1.3). */
  create(payload: CreateUserPayload): Promise<CreateUserResult> {
    return firstValueFrom(this.http.post<CreateUserResult>(this.base, payload));
  }

  /** Set this person's password (only for someone in this workspace alone, BP-1.3). */
  setPassword(
    id: string,
    password: string,
    mustChangePassword: boolean,
  ): Promise<{ passwordSet: true; mustChangePassword: boolean; activated: boolean }> {
    return firstValueFrom(
      this.http.post<{ passwordSet: true; mustChangePassword: boolean; activated: boolean }>(
        `${this.base}/${id}/set-password`,
        { password, mustChangePassword },
      ),
    );
  }

  /** Import sheet rows; dryRun only reports what would happen (BP-1.3). */
  importUsers(rows: ImportUserRow[], mustChangePassword: boolean, dryRun: boolean): Promise<ImportReport> {
    return firstValueFrom(
      this.http.post<ImportReport>(`${this.base}/import`, { rows, mustChangePassword, dryRun }),
    );
  }

  update(id: string, payload: UpdateUserPayload): Promise<UserDto> {
    return firstValueFrom(this.http.patch<UserDto>(`${this.base}/${id}`, payload));
  }

  /** `emailSent` is false when the API re-issued the token but SMTP refused it. */
  resendInvite(id: string): Promise<{ invitedAt: string; expiresAt: string; emailSent: boolean }> {
    return firstValueFrom(
      this.http.post<{ invitedAt: string; expiresAt: string; emailSent: boolean }>(
        `${this.base}/${id}/resend-invite`,
        {},
      ),
    );
  }

  /**
   * Admin-triggered password reset: emails this user a reset link so they set
   * the new password themselves. The admin never sees or chooses it.
   */
  resetPassword(id: string): Promise<{ sentTo: string; expiresInMin: number }> {
    return firstValueFrom(
      this.http.post<{ sentTo: string; expiresInMin: number }>(
        `${this.base}/${id}/reset-password`,
        {},
      ),
    );
  }

  deactivate(id: string): Promise<UserDto> {
    return firstValueFrom(this.http.post<UserDto>(`${this.base}/${id}/deactivate`, {}));
  }

  reactivate(id: string): Promise<UserDto> {
    return firstValueFrom(this.http.post<UserDto>(`${this.base}/${id}/reactivate`, {}));
  }

  // ---- M5 §3 user detail tabs (scope-aware; admin + manager) ----
  /**
   * Header profile via the scope-enforced endpoint (404 off-scope for managers).
   * OP256: no global error toast; the person page shows its own "not found" card or error line.
   */
  userSummary(id: string): Promise<UserDetailDto> {
    return firstValueFrom(this.http.get<UserDetailDto>(`${this.detailBase}/${id}`, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }
  userEnrolments(id: string, q: { status?: string; page?: number } = {}): Promise<UserTabPage<UserEnrolmentRow>> {
    let params = new HttpParams();
    if (q.status && q.status !== 'any') params = params.set('status', q.status);
    if (q.page) params = params.set('page', String(q.page));
    return firstValueFrom(this.http.get<UserTabPage<UserEnrolmentRow>>(`${this.detailBase}/${id}/enrolments`, { params }));
  }
  userQuizHistory(id: string, q: { course_id?: string; result?: string; page?: number } = {}): Promise<UserTabPage<UserQuizRow>> {
    let params = new HttpParams();
    if (q.course_id) params = params.set('course_id', q.course_id);
    if (q.result && q.result !== 'any') params = params.set('result', q.result);
    if (q.page) params = params.set('page', String(q.page));
    return firstValueFrom(this.http.get<UserTabPage<UserQuizRow>>(`${this.detailBase}/${id}/quiz-history`, { params }));
  }
  userActivity(id: string): Promise<UserActivity> {
    return firstValueFrom(this.http.get<UserActivity>(`${this.detailBase}/${id}/activity`));
  }

  /** M5 §2 — bulk user action. */
  bulkAction(
    userIds: string[],
    action: BulkAction,
    params: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<BulkActionResult> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return firstValueFrom(
      this.http.post<BulkActionResult>(`${this.base}/bulk-action`, { user_ids: userIds, action, params }, { headers }),
    );
  }
}
