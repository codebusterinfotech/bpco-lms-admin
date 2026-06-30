// src/app/core/api/lesson-content.api.service.ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AudioContent,
  ExternalLinkContent,
  GalleryContent,
  PdfContent,
  TextContent,
  VideoContent,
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

  // video (multipart upload — dev media pipeline)
  getVideo(lessonId: string): Promise<VideoContent | null> {
    return firstValueFrom(this.http.get<VideoContent | null>(`${this.base}/${lessonId}/video`));
  }
  uploadVideo(lessonId: string, file: File): Promise<VideoContent> {
    const form = new FormData();
    form.append('file', file, file.name);
    return firstValueFrom(this.http.post<VideoContent>(`${this.base}/${lessonId}/video`, form));
  }
  updateVideo(lessonId: string, minWatchPercent: number): Promise<VideoContent> {
    return firstValueFrom(
      this.http.patch<VideoContent>(`${this.base}/${lessonId}/video`, {
        min_watch_percent: minWatchPercent,
      }),
    );
  }

  // audio (multipart upload — dev media pipeline)
  getAudio(lessonId: string): Promise<AudioContent | null> {
    return firstValueFrom(this.http.get<AudioContent | null>(`${this.base}/${lessonId}/audio`));
  }
  uploadAudio(lessonId: string, file: File): Promise<AudioContent> {
    const form = new FormData();
    form.append('file', file, file.name);
    return firstValueFrom(this.http.post<AudioContent>(`${this.base}/${lessonId}/audio`, form));
  }
  updateAudio(lessonId: string, minListenPercent: number): Promise<AudioContent> {
    return firstValueFrom(
      this.http.patch<AudioContent>(`${this.base}/${lessonId}/audio`, {
        min_listen_percent: minListenPercent,
      }),
    );
  }

  // pdf (multipart upload — dev media pipeline)
  getPdf(lessonId: string): Promise<PdfContent | null> {
    return firstValueFrom(this.http.get<PdfContent | null>(`${this.base}/${lessonId}/pdf`));
  }
  uploadPdf(lessonId: string, file: File): Promise<PdfContent> {
    const form = new FormData();
    form.append('file', file, file.name);
    return firstValueFrom(this.http.post<PdfContent>(`${this.base}/${lessonId}/pdf`, form));
  }
  updatePdf(lessonId: string, autoCompleteOnLastPage: boolean): Promise<PdfContent> {
    return firstValueFrom(
      this.http.patch<PdfContent>(`${this.base}/${lessonId}/pdf`, {
        auto_complete_on_last_page: autoCompleteOnLastPage,
      }),
    );
  }

  // image gallery (multi-file upload — dev media pipeline)
  getGallery(lessonId: string): Promise<GalleryContent | null> {
    return firstValueFrom(
      this.http.get<GalleryContent | null>(`${this.base}/${lessonId}/gallery`),
    );
  }
  uploadGallery(lessonId: string, files: File[]): Promise<GalleryContent> {
    const form = new FormData();
    for (const f of files) form.append('files', f, f.name);
    return firstValueFrom(
      this.http.post<GalleryContent>(`${this.base}/${lessonId}/gallery`, form),
    );
  }
  reorderGallery(lessonId: string, order: string[]): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery`, { order }),
    );
  }
  updateGalleryImage(lessonId: string, imageId: string, caption: string | null): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery/${imageId}`, { caption }),
    );
  }
  removeGalleryImage(lessonId: string, imageId: string): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.delete<GalleryContent>(`${this.base}/${lessonId}/gallery/${imageId}`),
    );
  }
}
