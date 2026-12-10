// src/app/core/api/lesson-content.api.service.ts
import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AudioContent,
  EncodeStatus,
  ExternalLinkContent,
  GalleryContent,
  PdfContent,
  TextContent,
  TusTicket,
  VideoContent,
  YoutubeContent,
} from './course.types';
import { OwnMessage, ownMessageContext } from './skip-error-toast';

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
    opts: OwnMessage = {},
  ): Promise<T> {
    const form = new FormData();
    for (const f of files) form.append(field, f, f.name);
    return new Promise<T>((resolve, reject) => {
      this.http
        .post<T>(url, form, { reportProgress: true, observe: 'events', context: ownMessageContext(opts) })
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
    payload: { content_html?: string },
    opts: OwnMessage = {},
  ): Promise<TextContent> {
    return firstValueFrom(this.http.patch<TextContent>(`${this.base}/${lessonId}/text`, payload, { context: ownMessageContext(opts) }));
  }

  // youtube
  getYoutube(lessonId: string): Promise<YoutubeContent> {
    return firstValueFrom(this.http.get<YoutubeContent>(`${this.base}/${lessonId}/youtube`));
  }
  putYoutube(
    lessonId: string,
    payload: { youtube_url: string; min_watch_percent?: number | null; duration_seconds?: number },
    opts: OwnMessage = {},
  ): Promise<YoutubeContent> {
    return firstValueFrom(this.http.put<YoutubeContent>(`${this.base}/${lessonId}/youtube`, payload, { context: ownMessageContext(opts) }));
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
    opts: OwnMessage = {},
  ): Promise<ExternalLinkContent> {
    return firstValueFrom(
      this.http.put<ExternalLinkContent>(`${this.base}/${lessonId}/external-link`, payload, { context: ownMessageContext(opts) }),
    );
  }

  // video (multipart upload — dev media pipeline)
  getVideo(lessonId: string): Promise<VideoContent | null> {
    return firstValueFrom(this.http.get<VideoContent | null>(`${this.base}/${lessonId}/video`));
  }
  uploadVideo(lessonId: string, file: File, opts: OwnMessage = {}): Promise<VideoContent> {
    const form = new FormData();
    form.append('file', file, file.name);
    return firstValueFrom(this.http.post<VideoContent>(`${this.base}/${lessonId}/video`, form, { context: ownMessageContext(opts) }));
  }
  updateVideo(lessonId: string, minWatchPercent: number, opts: OwnMessage = {}): Promise<VideoContent> {
    return firstValueFrom(
      this.http.patch<VideoContent>(`${this.base}/${lessonId}/video`, {
        min_watch_percent: minWatchPercent,
      }, { context: ownMessageContext(opts) }),
    );
  }
  /** Create a Bunny Stream video + signed TUS ticket for a direct browser upload. */
  getVideoTusTicket(lessonId: string, sizeBytes: number, contentType: string): Promise<TusTicket> {
    // size_bytes and content_type: checked against the storage room, the video limit and
    // the video type before the browser uploads to Bunny (BP-1.8, LF72).
    return firstValueFrom(
      this.http.post<TusTicket>(`${this.base}/${lessonId}/video/tus-ticket`, { size_bytes: sizeBytes, content_type: contentType }),
    );
  }
  /** Poll Bunny Stream transcode progress after upload. */
  getVideoEncodeStatus(
    lessonId: string,
  ): Promise<EncodeStatus> {
    return firstValueFrom(
      this.http.get<EncodeStatus>(
        `${this.base}/${lessonId}/video/encode-status`,
      ),
    );
  }
  /** Persist the Bunny Stream video once the direct upload finishes. */
  finalizeVideo(lessonId: string, videoId: string, sizeBytes: number, opts: OwnMessage = {}): Promise<VideoContent> {
    return firstValueFrom(
      this.http.post<VideoContent>(`${this.base}/${lessonId}/video/finalize`, {
        video_id: videoId,
        size_bytes: sizeBytes,
      }, { context: ownMessageContext(opts) }),
    );
  }

  // audio (multipart upload — dev media pipeline)
  getAudio(lessonId: string): Promise<AudioContent | null> {
    return firstValueFrom(this.http.get<AudioContent | null>(`${this.base}/${lessonId}/audio`));
  }
  uploadAudio(lessonId: string, file: File, onProgress?: (pct: number) => void, opts: OwnMessage = {}): Promise<AudioContent> {
    return this.postFile<AudioContent>(`${this.base}/${lessonId}/audio`, [file], 'file', onProgress, opts);
  }
  updateAudio(lessonId: string, minListenPercent: number, opts: OwnMessage = {}): Promise<AudioContent> {
    return firstValueFrom(
      this.http.patch<AudioContent>(`${this.base}/${lessonId}/audio`, {
        min_listen_percent: minListenPercent,
      }, { context: ownMessageContext(opts) }),
    );
  }
  updateAudioThumbnail(lessonId: string, thumbnailUrl: string | null, opts: OwnMessage = {}): Promise<AudioContent> {
    return firstValueFrom(
      this.http.patch<AudioContent>(`${this.base}/${lessonId}/audio`, {
        thumbnail_url: thumbnailUrl,
      }, { context: ownMessageContext(opts) }),
    );
  }

  // pdf (multipart upload — dev media pipeline)
  getPdf(lessonId: string): Promise<PdfContent | null> {
    return firstValueFrom(this.http.get<PdfContent | null>(`${this.base}/${lessonId}/pdf`));
  }
  /** LF40: upload one image to place inside a text lesson; returns a link the editor can show. */
  uploadTextImage(lessonId: string, file: File, opts: OwnMessage = {}): Promise<{ url: string }> {
    return this.postFile<{ url: string }>(`${this.base}/${lessonId}/text/images`, [file], 'file', undefined, opts);
  }
  uploadPdf(lessonId: string, file: File, onProgress?: (pct: number) => void, opts: OwnMessage = {}): Promise<PdfContent> {
    return this.postFile<PdfContent>(`${this.base}/${lessonId}/pdf`, [file], 'file', onProgress, opts);
  }
  updatePdf(
    lessonId: string,
    autoCompleteOnLastPage: boolean,
    minPagesRead?: number | null,
    opts: OwnMessage = {},
  ): Promise<PdfContent> {
    const payload: { auto_complete_on_last_page: boolean; min_pages_read?: number | null } = {
      auto_complete_on_last_page: autoCompleteOnLastPage,
    };
    if (minPagesRead !== undefined) payload.min_pages_read = minPagesRead;
    return firstValueFrom(this.http.patch<PdfContent>(`${this.base}/${lessonId}/pdf`, payload, { context: ownMessageContext(opts) }));
  }

  // image gallery (multi-file upload — dev media pipeline)
  getGallery(lessonId: string): Promise<GalleryContent | null> {
    return firstValueFrom(
      this.http.get<GalleryContent | null>(`${this.base}/${lessonId}/gallery`),
    );
  }
  uploadGallery(lessonId: string, files: File[], onProgress?: (pct: number) => void, opts: OwnMessage = {}): Promise<GalleryContent> {
    return this.postFile<GalleryContent>(`${this.base}/${lessonId}/gallery`, files, 'files', onProgress, opts);
  }
  reorderGallery(lessonId: string, order: string[], opts: OwnMessage = {}): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery`, { order }, { context: ownMessageContext(opts) }),
    );
  }
  updateGalleryCompletion(lessonId: string, minImagesViewed: number | null, opts: OwnMessage = {}): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery`, {
        min_images_viewed: minImagesViewed,
      }, { context: ownMessageContext(opts) }),
    );
  }
  updateGalleryImage(lessonId: string, imageId: string, caption: string | null, opts: OwnMessage = {}): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.patch<GalleryContent>(`${this.base}/${lessonId}/gallery/${imageId}`, { caption }, { context: ownMessageContext(opts) }),
    );
  }
  removeGalleryImage(lessonId: string, imageId: string, opts: OwnMessage = {}): Promise<GalleryContent> {
    return firstValueFrom(
      this.http.delete<GalleryContent>(`${this.base}/${lessonId}/gallery/${imageId}`, { context: ownMessageContext(opts) }),
    );
  }
}
