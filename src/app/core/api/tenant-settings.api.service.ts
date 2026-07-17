// src/app/core/api/tenant-settings.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface TenantSettings {
  allow_lesson_delete_with_progress: boolean;
}

/** Tenant master settings (Settings page). */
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
}
