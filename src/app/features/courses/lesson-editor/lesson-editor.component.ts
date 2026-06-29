// src/app/features/courses/lesson-editor.component.ts
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LessonContentApiService } from '../../../core/api/lesson-content.api.service';
import { LessonContentType } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';

const UPLOAD_TYPES: LessonContentType[] = ['video', 'pdf', 'audio', 'image_gallery'];

/**
 * Per-type lesson content editor (Module 3, mockups 06-13).
 * text / youtube / external_link are fully wired; video/pdf/audio/gallery
 * (upload pipeline) and quiz (quiz builder) are stubbed pending their backend.
 */
@Component({
  selector: 'app-lesson-editor',
  imports: [FormsModule],
  templateUrl: './lesson-editor.component.html',
  styleUrl: './lesson-editor.component.scss',
})
export class LessonEditorComponent implements OnChanges {
  @Input({ required: true }) lessonId!: string;
  @Input({ required: true }) contentType!: LessonContentType;
  @Output() changed = new EventEmitter<void>();

  private contentApi = inject(LessonContentApiService);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedAt = signal<number | null>(null);

  // text
  readonly html = signal('');
  readonly autoComplete = signal(true);
  // youtube
  readonly youtubeUrl = signal('');
  readonly minWatch = signal<number | null>(null);
  readonly youtubeVideoId = signal<string | null>(null);
  // external link
  readonly extUrl = signal('');
  readonly buttonLabel = signal('Open Resource');
  readonly extDesc = signal('');

  isEditable(): boolean {
    return ['text', 'youtube', 'external_link'].includes(this.contentType);
  }
  stubTitle(): string {
    return this.contentType === 'quiz' ? 'Quiz builder' : 'Media upload';
  }
  stubText(): string {
    if (this.contentType === 'quiz')
      return 'Question and answer authoring arrives with the quiz module.';
    if (UPLOAD_TYPES.includes(this.contentType))
      return 'Direct upload (Bunny) for this content type arrives with the media pipeline.';
    return 'This content type is not editable yet.';
  }

  async ngOnChanges(): Promise<void> {
    this.error.set(null);
    this.savedAt.set(null);
    if (!this.isEditable()) return;
    this.loading.set(true);
    try {
      if (this.contentType === 'text') {
        const c = await this.contentApi.getText(this.lessonId);
        this.html.set(c.content_html ?? '');
        this.autoComplete.set(c.auto_complete_on_scroll);
      } else if (this.contentType === 'youtube') {
        const c = await this.contentApi.getYoutube(this.lessonId).catch(() => null);
        this.youtubeUrl.set(c?.youtube_url ?? '');
        this.minWatch.set(c?.min_watch_percent ?? null);
        this.youtubeVideoId.set(c?.youtube_video_id ?? null);
      } else if (this.contentType === 'external_link') {
        const c = await this.contentApi.getExternalLink(this.lessonId).catch(() => null);
        this.extUrl.set(c?.external_url ?? '');
        this.buttonLabel.set(c?.button_label ?? 'Open Resource');
        this.extDesc.set(c?.short_description ?? '');
      }
    } catch {
      /* content may not exist yet — fine */
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.contentType === 'text') {
        await this.contentApi.updateText(this.lessonId, {
          content_html: this.html(),
          auto_complete_on_scroll: this.autoComplete(),
        });
      } else if (this.contentType === 'youtube') {
        const c = await this.contentApi.putYoutube(this.lessonId, {
          youtube_url: this.youtubeUrl().trim(),
          min_watch_percent: this.minWatch(),
        });
        this.youtubeVideoId.set(c.youtube_video_id);
      } else if (this.contentType === 'external_link') {
        await this.contentApi.putExternalLink(this.lessonId, {
          external_url: this.extUrl().trim(),
          button_label: this.buttonLabel().trim() || 'Open Resource',
          short_description: this.extDesc().trim() || null,
        });
      }
      this.savedAt.set(Date.now());
      this.changed.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save content.');
    } finally {
      this.saving.set(false);
    }
  }
}
