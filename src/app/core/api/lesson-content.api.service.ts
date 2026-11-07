// src/app/core/api/lesson-content.api.service.ts
import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AudioContent,
  ExternalLinkContent,
  GalleryContent,
  PdfContent,
  TextContent,
  TusTicket,
  VideoContent,
  YoutubeContent,
} from './course.types';

/** Module 3 lesson-content endpoints (text / youtube / external-link). */
@Injectable({ providedIn: 'root' })
export class LessonContentApiService {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/lessons`;

  /** POST file(s) with upload-progress reporting; resolves with the final body. */
  private postFile<T>(
    url: string,
    files: File[],
    field: string,
    onProgress?: (pct: number) => void,
  ): Promise<T> {
    const form = new FormData();
    for (const f of files) form.append(field, f, f.name);
    return new Promise<T>((resolve, reject) => {
      this.http
        .post<T>(url, form, { reportProgress: true, observe: 'events' })
        .subscribe({
          next: (ev) => {
            if (ev.type === HttpEventType.UploadProgress && ev.total) {
              onProgress?.(Math.round((ev.loaded / ev.total) * 100));
            } else if (ev.type === HttpEventType.Response) {
              resolve(ev.body as T);
            }
          },
          error: reject,
        });
    });
  }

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
  /** Create a Bunny Stream video + signed TUS ticket for a direct browser upload. */
  getVideoTusTicket(lessonId: string, sizeBytes: number): Promise<TusTicket> {
    // size_bytes: checked against the storage limit before the browser uploads to Bunny (BP-1.8).
    return firstValueFrom(
      this.http.post<TusTicket>(`${this.base}/${lessonId}/video/tus-ticket`, { size_bytes: sizeBytes }),
    );
  }
  /** Poll Bunny Stream transcode progress after upload. */
  getVideoEncodeStatus(
    lessonId: string,
  ): Promise<{ encoding: boolean; progress: number; state: 'ready' | 'processing' | 'error' }> {
    return firstValueFrom(
      this.http.get<{ encoding: boolean; progress: number; state: 'ready' | 'processing' | 'error' }>(
        `${this.base}/${lessonId}/video/encode-status`,
      ),
    );
  }
  /** Persist the Bunny Stream video once the direct upload finishes. */
  finalizeVideo(lessonId: string, videoId: string, sizeBytes: number): Promise<VideoContent> {
    return firstValueFrom(
      this.http.post<VideoContent>(`${this.base}/${lessonId}/video/finalize`, {
        video_id: videoId,
        size_bytes: sizeBytes,
      }),
    );
  }

  // audio (multipart upload — dev media pipeline)
  getAudio(lessonId: string): Promise<AudioContent | null> {
    return firstValueFrom(this.http.get<AudioContent | null>(`${this.base}/${lessonId}/audio`));
  }
  uploadAudio(lessonId: string, file: File, onProgress?: (pct: number) => void): Promise<AudioContent> {
    return this.postFile<AudioContent>(`${this.base}/${lessonId}/audio`, [file], 'file', onProgress);
  }
  updateAudio(lessonId: string, minListenPercent: number): Promise<AudioContent> {
    return firstValueFrom(
      this.http.patch<AudioContent>(`${this.base}/${lessonId}/audio`, {
        min_listen_percent: minListenPercent,
      }),
    );
  }
  updateAudioThumbnail(lessonId: string, thumbnailUrl: string | null): Promise<AudioContent> {
    return firstValueFrom(
      this.http.patch<AudioContent>(`${this.base}/${lessonId}/audio`, {
        thumbnail_url: thumbnailUrl,
      }),
    );
  }

  // pdf (multipart upload — dev media pipeline)
  getPdf(lessonId: string): Promise<PdfContent | null> {
    return firstValueFrom(this.http.get<PdfContent | null>(`${this.base}/${lessonId}/pdf`));
  }
  /** LF40: upload one image to place inside a text lesson; returns a link the editor can show. */
  uploadTextImage(lessonId: string, file: File): Promise<{ url: string }> {
    return this.postFile<{ url: string }>(`${this.base}/${lessonId}/text/images`, [file], 'file');
  }
  uploadPdf(lessonId: string, file: File, onProgress?: (pct: number) => void): Promise<PdfContent> {
    return this.postFile<PdfContent>(`${this.base}/${lessonId}/pdf`, [file], 'file', onProgress);
  }
  updatePdf(
    lessonId: string,
    autoCompleteOnLastPage: boolean,
    minPagesRead?: number | null,
  ): Promise<PdfContent> {
    const payload: { auto_complete_on_last_page: boolean; min_pages_read?: number | null } = {
      auto_complete_on_last_page: autoCompleteOnLastPage,
    };
    if (minPagesRead !== undefined) payload.min_pages_read = minPagesRead;
    return firstValueFrom(this.http.patch<PdfContent>(`${this.base}/${lessonId}/pdf`, payload));
  }

  // image gallery (multi-file upload — dev media pipeline)
  getGallery(lessonId: string): Promise<GalleryContent | null> {
    return firstValueFrom(
      this.http.get<GalleryContent | null>(`${this.base}/${lessonId}/gallery`),
    );
  }
  uploadGallery(lessonId: string, files: File[], onProgress?: (pct: number) => void): Promise<GalleryContent> {
    return this.postFile<GalleryContent>(`${this.base}/${lessonId}/gallery`, files, 'files', onProgress);
  }
  reorderGallery(lessonId: string, order: string[]): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery`, { order }),
    );
  }
  updateGalleryCompletion(lessonId: string, minImagesViewed: number | null): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery`, {
        min_images_viewed: minImagesViewed,
      }),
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
