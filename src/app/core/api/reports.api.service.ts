// src/app/core/api/reports.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PAGE_MAX, allPages, dataPage } from './all-pages';

export interface ComplianceSnapshot {
  overdue_count: number;
  due_next_7_days_count: number;
  departments_at_risk_count: number;
  scope: string;
  computed_at: string;
}

export interface ReportPage {
  data: Record<string, unknown>[];
  pagination: { page: number; page_size: number; total: number; total_pages: number };
  scope: string;
  filters_echoed?: Record<string, unknown>;
  view?: string;
}

export interface ExportRow {
  id: string;
  report_type: string;
  status: string;
  row_count: number | null;
  file_size_bytes: number | null;
  truncated: boolean;
  filename?: string | null;
  requested_at: string;
  completed_at: string | null;
  expires_at: string | null;
  error_code?: string | null;
  error_message?: string | null;
}

export type ReportType = 'learner-progress' | 'department-summary' | 'overdue-at-risk' | 'quiz-performance' | 'certificate-issuance';

/** M5 §4/§5 — reports + CSV export lifecycle. */
@Injectable({ providedIn: 'root' })
export class ReportsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/reports`;

  complianceSnapshot(): Promise<ComplianceSnapshot> {
    return firstValueFrom(this.http.get<ComplianceSnapshot>(`${this.base}/compliance-snapshot`));
  }

  report(type: ReportType, query: Record<string, unknown> = {}): Promise<ReportPage> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<ReportPage>(`${this.base}/${type}`, { params }));
  }

  /** OP162: every row of a report shown whole on screen (Department Summary), 100 a page. */
  reportAll(type: ReportType, query: Record<string, unknown> = {}): Promise<ReportPage['data']> {
    return allPages((page) => this.report(type, { ...query, page, page_size: PAGE_MAX }).then(dataPage));
  }

  // §5 CSV exports
  listExports(): Promise<{ data: ExportRow[] }> {
    return firstValueFrom(this.http.get<{ data: ExportRow[] }>(`${this.base}/exports`));
  }
  createExport(type: string, filters: Record<string, unknown>): Promise<ExportRow> {
    return firstValueFrom(this.http.post<ExportRow>(`${this.base}/${type}/exports`, filters));
  }
  getExport(id: string): Promise<ExportRow> {
    return firstValueFrom(this.http.get<ExportRow>(`${this.base}/exports/${id}`));
  }
  downloadExport(id: string): Promise<{ download_url: string; filename: string }> {
    return firstValueFrom(this.http.get<{ download_url: string; filename: string }>(`${this.base}/exports/${id}/download`));
  }
  /** Fetch the CSV as a blob (credentials sent automatically) and trigger a browser download. */
  async downloadFile(id: string, filename: string): Promise<void> {
    const blob = await firstValueFrom(
      this.http.get(`${this.base}/exports/${id}/file`, { responseType: 'blob', withCredentials: true }),
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}
