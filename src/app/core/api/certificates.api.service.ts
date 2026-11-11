// src/app/core/api/certificates.api.service.ts
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SKIP_ERROR_TOAST } from './error.interceptor';

export interface CertIssuanceRow {
  id: string; certificate_id_text: string;
  learner: { id: string; full_name: string; email: string; avatar_url: string | null };
  department_name?: string | null;
  course: { id: string; title: string };
  issued_at: string | null; expires_at: string | null; expires_soon: boolean;
  status: 'active' | 'expired' | 'revoked';
  signatory_name: string | null; reissue_count: number;
  verification_url: string; download_available: boolean;
}
export interface CertIssuancePage {
  data: CertIssuanceRow[]; total: number; page: number; page_size: number; scope: string;
}

export interface CertSignatoryRef { id: string; full_name: string; designation: string; has_signature: boolean; }
export interface CertTemplate {
  id: string; title: string; subtitle: string | null; secondary_line: string | null;
  default_signatory: CertSignatoryRef | null; logo_url: string | null;
  primary_color_hex: string; version: number; preview_url_hint: string; updated_at: string | null;
}
export interface Signatory {
  id: string; full_name: string; designation: string; has_signature: boolean;
  signature_url: string | null; is_default: boolean; archived_at: string | null;
  referenced_by_courses_count: number; issued_certificates_count: number;
}

/** LF6: certificates waiting for a signatory, failed on our side, and whether a run is issuing them now. */
export interface CertWaitingSummary { waiting: number; failed: number; issuing: boolean; }

/** M6 §1–§2 — certificate template + signatories admin. */
@Injectable({ providedIn: 'root' })
export class CertificatesApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin`;

  waitingSummary(): Promise<CertWaitingSummary> {
    return firstValueFrom(this.http.get<CertWaitingSummary>(`${this.base}/certificate-requests/summary`));
  }

  getTemplate(): Promise<CertTemplate> {
    return firstValueFrom(this.http.get<CertTemplate>(`${this.base}/certificate-templates`));
  }
  patchTemplate(body: Record<string, unknown>): Promise<CertTemplate> {
    // LF64: the settings page shows its own "Save failed" with the reason, so no global toast.
    return firstValueFrom(this.http.patch<CertTemplate>(`${this.base}/certificate-templates`, body, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }
  /** Preview PNG URL (cache-busted). Query params override sample data. */
  previewUrl(q: Record<string, string> = {}): string {
    const params = new URLSearchParams({ _t: String(Date.now()), ...q });
    return `${this.base}/certificate-templates/preview?${params.toString()}`;
  }

  listSignatories(includeArchived = false): Promise<{ signatories: Signatory[] }> {
    const qs = includeArchived ? '?include_archived=true' : '';
    return firstValueFrom(this.http.get<{ signatories: Signatory[] }>(`${this.base}/certificate-signatories${qs}`));
  }
  /** The signatory window shows its own "Save failed" message (LF30), so no global toast. */
  createSignatory(body: { full_name: string; designation: string; is_default?: boolean }): Promise<Signatory> {
    return firstValueFrom(this.http.post<Signatory>(`${this.base}/certificate-signatories`, body, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    }));
  }
  /** `ownMessage`: the caller shows its own error, so no global toast (LF30). */
  patchSignatory(id: string, body: Record<string, unknown>, opts: { ownMessage?: boolean } = {}): Promise<Signatory> {
    return firstValueFrom(this.http.patch<Signatory>(`${this.base}/certificate-signatories/${id}`, body, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, !!opts.ownMessage),
    }));
  }
  /** The signatory window shows its own message when this fails (LF6), so no global toast. */
  uploadSignature(id: string, file: File): Promise<{ id: string; signature_url: string; uploaded_at: string }> {
    const fd = new FormData();
    fd.append('file', file);
    return firstValueFrom(this.http.post<{ id: string; signature_url: string; uploaded_at: string }>(`${this.base}/certificate-signatories/${id}/signature`, fd, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    }));
  }
  /** LF64: the settings page shows its own "Cannot archive" with the reason, so no global toast. */
  archiveSignatory(id: string): Promise<{ id: string; archived_at: string; affected_course_overrides: string[] }> {
    return firstValueFrom(this.http.delete<{ id: string; archived_at: string; affected_course_overrides: string[] }>(`${this.base}/certificate-signatories/${id}`, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }

  // ---- §4 issuance report + §3 per-cert actions ----
  issuanceReport(query: Record<string, unknown> = {}): Promise<CertIssuancePage> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<CertIssuancePage>(`${this.base}/reports/certificate-issuance`, { params }));
  }
  exportIssuance(filters: Record<string, unknown>): Promise<{ export_id: string; status: string }> {
    return firstValueFrom(this.http.post<{ export_id: string; status: string }>(`${this.base}/reports/certificate-issuance/exports`, { filters }));
  }
  /** LF64: re-issue and revoke: the window shows its own message with the reason, so no global toast. */
  reissue(id: string, body: { reason: string; notify_learner?: boolean }): Promise<{ reissue_count: number }> {
    return firstValueFrom(this.http.post<{ reissue_count: number }>(`${this.base}/certificates/${id}/reissue`, body, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }
  revoke(id: string, body: { reason: string }): Promise<{ status: string }> {
    return firstValueFrom(this.http.post<{ status: string }>(`${this.base}/certificates/${id}/revoke`, body, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }
  /** Learner download endpoint (admin allowed) — fetch as blob + save. */
  async downloadCert(certIdText: string): Promise<void> {
    const blob = await firstValueFrom(this.http.get(`${environment.apiBaseUrl}/learner/certificates/${certIdText}/download`, { responseType: 'blob', withCredentials: true }));
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${certIdText}.pdf`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }
  previewImageUrl(certIdText: string): string {
    return `${environment.apiBaseUrl}/learner/certificates/${certIdText}/preview.png`;
  }
}
