// src/app/core/api/notifications.api.service.ts
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface AdminNotification {
  id: string;
  event_key: string;
  title: string;
  body: string;
  icon: string | null;
  priority: 'low' | 'normal' | 'high';
  action_url: string | null;
  action_label: string | null;
  metadata: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}
export interface NotificationPage {
  data: AdminNotification[];
  unread_count: number;
  pagination: { page: number; page_size: number; total: number; total_pages: number };
}

/** M5 §8 — admin notification inbox + SSE stream. */
/** One row of the workspace "Notification settings" page (LF15). */
export interface NotificationSetting {
  event_key: string;
  label: string;
  description: string;
  audience: 'learner' | 'admin';
  mandatory: boolean;
  in_app_enabled: boolean;
}

@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/notifications`;

  /** LF15: notice types the app sends, with the workspace on/off for each. */
  settings(): Promise<{ items: NotificationSetting[] }> {
    return firstValueFrom(this.http.get<{ items: NotificationSetting[] }>(`${environment.apiBaseUrl}/admin/notification-settings`));
  }

  /** LF15: switch one type on or off for the whole workspace. */
  setSetting(eventKey: string, inAppEnabled: boolean): Promise<{ event_key: string; in_app_enabled: boolean }> {
    return firstValueFrom(this.http.patch<{ event_key: string; in_app_enabled: boolean }>(
      `${environment.apiBaseUrl}/admin/notification-settings/${encodeURIComponent(eventKey)}`, { in_app_enabled: inAppEnabled }));
  }

  list(query: Record<string, unknown> = {}): Promise<NotificationPage> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return firstValueFrom(this.http.get<NotificationPage>(this.base, { params }));
  }
  markRead(id: string): Promise<{ unread_count: number }> {
    return firstValueFrom(this.http.patch<{ unread_count: number }>(`${this.base}/${id}/read`, {}));
  }
  markAllRead(): Promise<{ marked_read_count: number; unread_count: number }> {
    return firstValueFrom(this.http.post<{ marked_read_count: number; unread_count: number }>(`${this.base}/mark-all-read`, {}));
  }
  /** Open the SSE stream. Caller closes the returned EventSource on teardown. */
  openStream(): EventSource {
    return new EventSource(`${this.base}/stream`, { withCredentials: true });
  }
}
