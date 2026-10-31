// src/app/core/api/audit.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AuditLogRow {
  id: string;
  action: string;
  category: string;
  entity_type: string | null;
  entity_id: string | null;
  entity_label: string | null;
  before_value: unknown;
  after_value: unknown;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  actor: string | null;
}

export interface AuditLogQuery {
  page: number;
  q?: string;
  category?: string;
  from?: string;
  to?: string;
}

export interface AuditLogPage {
  data: AuditLogRow[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
}

@Injectable({ providedIn: 'root' })
export class AuditApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/audit-logs`;

  list(query: AuditLogQuery): Promise<AuditLogPage> {
    let params = new HttpParams().set('page', query.page);
    for (const key of ['q', 'category', 'from', 'to'] as const) {
      const value = query[key];
      if (value) params = params.set(key, value);
    }
    return firstValueFrom(this.http.get<AuditLogPage>(this.base, { params }));
  }
}
