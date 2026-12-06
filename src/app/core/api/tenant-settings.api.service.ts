// src/app/core/api/tenant-settings.api.service.ts
import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_ERROR_TOAST } from './error.interceptor';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { QuizSettings } from './course.types';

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
  /** OP160 step 11: the settings every new quiz starts with. */
  quiz_defaults: QuizSettings;
  /** OP174: fixed unlock dates and unlock days open at 12:00 AM in this zone (IANA name). */
  time_zone: string;
}

/** Tenant master settings + branding (Settings page). */
@Injectable({ providedIn: 'root' })
export class TenantSettingsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/tenant-settings`;

  get(): Promise<TenantSettings> {
    return firstValueFrom(this.http.get<TenantSettings>(this.base));
  }

  /** Quiz defaults: only the fields sent change (OP160 step 11). */
  patch(body: Partial<Omit<TenantSettings, 'quiz_defaults'>> & { quiz_defaults?: Partial<QuizSettings> }): Promise<TenantSettings> {
    // LF64: the settings page shows its own message with the reason, so no global toast.
    return firstValueFrom(this.http.patch<TenantSettings>(this.base, body, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }

  uploadLogo(file: File): Promise<{ logo_url: string; uploaded_at: string }> {
    const form = new FormData();
    form.append('file', file);
    return firstValueFrom(this.http.post<{ logo_url: string; uploaded_at: string }>(`${this.base}/logo`, form, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }));
  }

  removeLogo(): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/logo`));
  }
}
