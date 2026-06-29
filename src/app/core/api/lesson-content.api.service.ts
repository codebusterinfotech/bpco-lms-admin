// src/app/core/api/lesson-content.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ExternalLinkContent,
  TextContent,
  YoutubeContent,
} from './course.types';

/** Module 3 lesson-content endpoints (text / youtube / external-link). */
@Injectable({ providedIn: 'root' })
export class LessonContentApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/lessons`;

  // text
  getText(lessonId: string): Promise<TextContent> {
    return firstValueFrom(this.http.get<TextContent>(`${this.base}/${lessonId}/text`));
  }
  updateText(
    lessonId: string,
    payload: { content_html?: string; auto_complete_on_scroll?: boolean },
  ): Promise<TextContent> {
    return firstValueFrom(this.http.patch<TextContent>(`${this.base}/${lessonId}/text`, payload));
  }

  // youtube
  getYoutube(lessonId: string): Promise<YoutubeContent> {
    return firstValueFrom(this.http.get<YoutubeContent>(`${this.base}/${lessonId}/youtube`));
  }
  putYoutube(
    lessonId: string,
    payload: { youtube_url: string; min_watch_percent?: number | null },
  ): Promise<YoutubeContent> {
    return firstValueFrom(this.http.put<YoutubeContent>(`${this.base}/${lessonId}/youtube`, payload));
  }

  // external link
  getExternalLink(lessonId: string): Promise<ExternalLinkContent> {
    return firstValueFrom(
      this.http.get<ExternalLinkContent>(`${this.base}/${lessonId}/external-link`),
    );
  }
  putExternalLink(
    lessonId: string,
    payload: { external_url: string; button_label?: string; short_description?: string | null },
  ): Promise<ExternalLinkContent> {
    return firstValueFrom(
      this.http.put<ExternalLinkContent>(`${this.base}/${lessonId}/external-link`, payload),
    );
  }
}
