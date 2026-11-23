// src/app/core/api/audit.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** A "Changes" row (OP71). Never carries the IP: the workspace does not see it (DEC-186). */
export interface AuditLogRow {
  id: string;
  action: string;
  category: string;
  entity_type: string | null;
  entity_id: string | null;
  entity_label: string | null;
  course_id: string | null;
  course_title: string | null;
  before_value: unknown;
  after_value: unknown;
  details: Record<string, unknown> | null;
  created_at: string;
  user_id: string | null;
  /** The role at the time: tenant_admin, instructor, manager, learner, system, elevityhub; null before OP71. */
  actor_role: string | null;
  actor: string | null;
  actor_email: string | null;
  /** "Chrome on Windows". */
  device: string | null;
}

/** A "Sign-in activity" row (OP71). */
export interface SignInRow {
  id: string;
  occurred_at: string;
  /** Null when the email is not a member of this workspace. */
  user_id: string | null;
  person: string | null;
  email_masked: string | null;
  event: string;
  result: 'success' | 'failed';
  reason: string | null;
  method: string | null;
  source: 'workspace' | 'central' | null;
  attempt_no: number | null;
  details: Record<string, unknown> | null;
  device: string | null;
  /** This wrong password or code locked the sign-in. */
  locked_after: boolean;
}

export interface AuditLogQuery {
  page: number;
  q?: string;
  category?: string;
  from?: string;
  to?: string;
  user_id?: string;
}

export interface SignInQuery {
  page: number;
  q?: string;
  group?: string;
  result?: string;
  from?: string;
  to?: string;
  user_id?: string;
}

export interface AuditPage<T> {
  data: T[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
  /** An instructor with no course, or a manager with nobody reporting to them. */
  scope_empty?: boolean;
}
export type AuditLogPage = AuditPage<AuditLogRow>;
export type SignInPage = AuditPage<SignInRow>;

function paramsOf(query: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class AuditApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/audit-logs`;

  list(query: AuditLogQuery): Promise<AuditLogPage> {
    return firstValueFrom(this.http.get<AuditLogPage>(this.base, { params: paramsOf(query) }));
  }

  signIns(query: SignInQuery): Promise<SignInPage> {
    return firstValueFrom(this.http.get<SignInPage>(`${this.base}/sign-ins`, { params: paramsOf(query) }));
  }
}
