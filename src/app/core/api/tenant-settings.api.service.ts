// src/app/core/api/tenant-settings.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface TenantSettings {
  allow_lesson_delete_with_progress: boolean;
  /** Cookie-authenticated URL of the branding logo; null when none is set. */
  logo_url: string | null;
  /**
   * Days a deleted lesson's video is kept in Bunny before it is permanently
   * removed. Restoring the lesson within this window cancels the deletion.
   */
  bunny_video_delete_after_days: number;
  /** Admins without 2FA are blocked until they set it up (DEC-24). */
  require_admin_2fa: boolean;
}

/** Tenant master settings + branding (Settings page). */
@Injectable({ providedIn: 'root' })
export class TenantSettingsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/tenant-settings`;

  get(): Promise<TenantSettings> {
    return firstValueFrom(this.http.get<TenantSettings>(this.base));
  }

  patch(body: Partial<TenantSettings>): Promise<TenantSettings> {
    return firstValueFrom(this.http.patch<TenantSettings>(this.base, body));
  }

  uploadLogo(file: File): Promise<{ logo_url: string; uploaded_at: string }> {
    const form = new FormData();
    form.append('file', file);
    return firstValueFrom(this.http.post<{ logo_url: string; uploaded_at: string }>(`${this.base}/logo`, form));
  }

  removeLogo(): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/logo`));
  }
}
