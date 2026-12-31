// src/app/features/courses/lesson-editor.component.ts
import { readYoutubeLength } from './youtube-length';
import { storageFullMessage } from '../../../core/auth/workspace-limits';
import { AuthService } from '../../../core/auth/auth.service';
import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
import { QuillEditorComponent } from 'ngx-quill';
import * as tus from 'tus-js-client';
import { LessonContentApiService } from '../../../core/api/lesson-content.api.service';
import { LessonsApiService } from '../../../core/api/lessons.api.service';
import { GalleryImage, LessonContentType } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';
import { formatBytes, IMAGE_OPTIMISE_NOTE, tooLargeMessage, withinLimit } from '../../../core/upload/upload-limits';
import { UploadLimitsStore } from '../../../core/upload/upload-limits.store';
import { QuizEditorComponent } from '../quiz-editor/quiz-editor.component';
import { PdfPreviewComponent } from './pdf-preview.component';
import { EncodeWatcher } from './encode-watcher';
import { CourseChanges } from '../course-changes';
import Quill from 'quill';
import { installLinkBox } from '../../../shared/editor/quill-link';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

const OPENED = 'Off: the lesson is marked complete as soon as the learner opens it.';
/** OP164 to OP167: the Completion card text for each type, On and Off (agreed with the user, batch 2). */
const COMPLETION_TEXT: Partial<Record<LessonContentType, { on: string; off: string }>> = {
  video: {
    on: 'On: the learner must watch at least the percentage below, then press Mark complete.',
    off: `${OPENED} They do not need to watch anything.`,
  },
  audio: {
    on: 'On: the learner must listen to at least the percentage below, then press Mark complete.',
    off: `${OPENED} They do not need to listen to anything.`,
  },
  youtube: {
    // OP181 (DEC-222 answer 4): with tracking blocked a learner cannot complete; Off is the way out.
    on: "On: the learner must watch at least the percentage below, then press Mark complete. If a learner's browser blocks YouTube tracking, they cannot complete this lesson until they allow it. Turn this Off if that is a problem.",
    off: `${OPENED} They do not need to watch anything.`,
  },
  pdf: {
    on: 'On: the lesson completes by itself when the learner reaches the page below. Set to the last page, it follows the file if you upload a longer PDF.',
    off: `${OPENED} They do not need to read any page.`,
  },
  image_gallery: {
    on: 'On: the learner must view the number of images below, then press Mark complete. Set to all images, it includes images you add later.',
    off: `${OPENED} They do not need to view the images.`,
  },
  text: {
    on: 'On: the lesson completes by itself when the learner scrolls to the end of the article.',
    off: `${OPENED} They do not need to scroll to the end.`,
  },
  external_link: {
    on: 'On: the lesson completes by itself when the learner clicks the link button. Opening the lesson page alone is not enough.',
    off: 'Off: the lesson is marked complete as soon as the learner opens the lesson page, even if they never click the link.',
  },
};

/** OP184: the Link button label when the admin leaves the box blank (same as the API default). */
export const DEFAULT_LINK_LABEL = 'Open resource';

// Quill defaults size/align to CSS classes (ql-size-*, ql-align-*), but the
// server sanitizer strips class="", so those get lost on save. Switch them to
// inline-style attributors so applied/pasted text size + alignment persist.
// (color/background are already inline-style attributors in Quill by default.)
const SizeStyle = Quill.import('attributors/style/size') as { whitelist: string[] | null };
SizeStyle.whitelist = null; // accept any font-size, including values pasted from Word/Docs
Quill.register(SizeStyle as never, true);
Quill.register(Quill.import('attributors/style/align') as never, true);

/** LF40: picture types a text lesson accepts (same as a gallery; no SVG, which can carry script). */
const TEXT_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const Delta = Quill.import('delta') as unknown as new () => unknown;

/**
 * Per-type lesson content editor (Module 3, mockups 06-13).
 * text / youtube / external_link are fully wired; video/pdf/audio/gallery
 * (upload pipeline) and quiz (quiz builder) are stubbed pending their backend.
 */
@Component({
  selector: 'app-lesson-editor',
  imports: [KeyActivateDirective, FormsModule, QuillEditorComponent, QuizEditorComponent, PdfPreviewComponent, HelpTipComponent],
  templateUrl: './lesson-editor.component.html',
  styleUrl: './lesson-editor.component.scss',
})
export class LessonEditorComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) lessonId!: string;
  @Input({ required: true }) contentType!: LessonContentType;
  /** OP219: the course is archived; everything shows, nothing can be changed (the API refuses edits). */
  @Input() readOnly = false;
  private readonly changed = inject(CourseChanges);
  /** True whenever a save/upload is in flight — lets the builder show "Saving…". */
  @Output() busyChange = new EventEmitter<boolean>();
  /** Whole-minute duration read from an uploaded video/audio — auto-fills the lesson's estimated time. */
  @Output() durationDetected = new EventEmitter<number>();
  /** LF28: the real clip length (seconds) of this video/audio lesson, or null while not known. */
  @Output() mediaLength = new EventEmitter<number | null>();
  /** OP160 step 3: a quiz question on this lesson is unfinished (not saved), so leaving would lose it. */
  @Output() unfinishedChange = new EventEmitter<boolean>();
  /** OP160 step 3: the quiz editor is saving a question. */
  readonly quizBusy = signal(false);

  private contentApi = inject(LessonContentApiService);
  private lessonsApi = inject(LessonsApiService);
  private auth = inject(AuthService);
  private sanitizer = inject(DomSanitizer);
  private toast = inject(MessageService);
  private uploadLimits = inject(UploadLimitsStore);

  /** Any in-flight save or media upload (video/audio/pdf/gallery/YouTube/external). */
  readonly busy = computed(() =>
    this.saving() ||
    this.ytSaving() ||
    this.extSaving() ||
    this.videoUploading() ||
    this.audioUploading() ||
    this.pdfUploading() ||
    this.galUploading() ||
    this.quizBusy(),
  );

  constructor() {
    void this.uploadLimits.load(); // LF83: live upload limits
    // Mirror upload/save activity up to the builder header status pill.
    effect(() => this.busyChange.emit(this.busy()));
  }

  /** Reject a wrong file type: inline message + error toaster. */
  private rejectType(detail: string): void {
    this.error.set(detail);
    this.toast.add({ severity: 'error', summary: 'Wrong file type', detail, life: 4000 });
  }

  /** Reject an over-sized file: inline message + error toaster. */
  private rejectSize(detail: string): void {
    this.error.set(detail);
    this.toast.add({ severity: 'error', summary: 'File too large', detail, life: 5000 });
  }

  /**
   * Guard one file against a byte cap before any upload starts. Mirrors the
   * multer limits the API enforces (lesson-content.controller.ts), so an
   * over-sized pick fails instantly instead of after a long doomed upload.
   */
  /** Storage left on the plan (BP-1.8)? Says so before uploading anything. */
  private async roomFor(bytes: number): Promise<boolean> {
    const msg = storageFullMessage(await this.auth.loadWorkspaceStatus(), bytes);
    if (!msg) return true;
    this.error.set(msg);
    return false;
  }

  private withinSize(file: File, max: number, label: string): boolean {
    if (withinLimit(file, max)) return true;
    this.rejectSize(tooLargeMessage(file, max, label));
    return false;
  }

  /** Bumped when transcoding finishes to force the iframe to reload past Bunny's "Processing" placeholder. */
  readonly videoReloadKey = signal(0);
  /**
   * Memoized so the iframe src keeps a stable object identity across change
   * detection — recomputing it per CD pass reloads (blinks) the Bunny player
   * on every unrelated edit. Only re-derives when the video URL (or reload key) changes.
   */
  readonly safeEmbed = computed<SafeResourceUrl>(() => {
    let url = this.videoUrl() ?? '';
    if (url) {
      const params = ['autoplay=false']; // never auto-play; learner presses play
      const k = this.videoReloadKey();
      if (k) params.push('r=' + k);
      url += (url.includes('?') ? '&' : '?') + params.join('&');
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  /** Reads a media file's duration client-side and returns whole minutes (rounded up, min 1). */
  private readDurationMinutes(file: File, kind: 'video' | 'audio'): Promise<number | null> {
    return new Promise((resolve) => {
      const el = document.createElement(kind) as HTMLMediaElement;
      el.preload = 'metadata';
      const url = URL.createObjectURL(file);
      const finish = (val: number | null) => {
        URL.revokeObjectURL(url);
        resolve(val);
      };
      el.onloadedmetadata = () => {
        const secs = el.duration;
        finish(isFinite(secs) && secs > 0 ? Math.max(1, Math.round(secs / 60)) : null); // LF28: nearest minute, not up
      };
      el.onerror = () => finish(null);
      el.src = url;
    });
  }

  readonly loading = signal(false);

  // ---- OP164 to OP167: the lesson's Completion switch (every type but Quiz) -----------------
  /** Switch Off: the lesson is completed as soon as the learner opens it. */
  readonly completeOnOpen = signal(false);
  /** The @Input contentType as a signal, so the computed values below follow a lesson change. */
  private readonly type = signal<LessonContentType | null>(null);
  readonly completionLoaded = signal(false);
  readonly completionSaving = signal(false);
  readonly quizPassHint =
    'Need a quiz pass before the learner moves on? Add a Required Quiz lesson after this one and set drip to Sequential.';
  /** The card shows once the lesson has something to complete (as the old per-type cards did). */
  readonly showCompletion = computed(() => {
    switch (this.type()) {
      case 'video': return !!this.videoUrl();
      case 'audio': return !!this.audioUrl();
      case 'youtube': return !!this.ytId();
      case 'pdf': return !!this.pdfUrl();
      case 'image_gallery': return this.galImages().length > 0;
      case 'text': case 'external_link': return true;
      default: return false;
    }
  });
  /** What On and Off mean for this type, in the words agreed with the user (batch 2). */
  readonly completionText = computed(() => {
    const type = this.type();
    const t = type ? COMPLETION_TEXT[type] : undefined;
    if (!t) return '';
    return this.completeOnOpen() ? t.off : t.on;
  });
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedAt = signal<number | null>(null);

  // text (rich-text editor)
  @ViewChild('rteCanvas') rteCanvas?: ElementRef<HTMLDivElement>;
  readonly html = signal('');
  // Upload caps: the live limits from the platform settings (LF83, UploadLimitsStore);
  // don't hardcode them here.
  get TEXT_MAX_BYTES(): number { return this.uploadLimits.limits().lessonTextHtml; }
  get VIDEO_MAX_BYTES(): number { return this.uploadLimits.limits().video; }
  get AUDIO_MAX_BYTES(): number { return this.uploadLimits.limits().audio; }
  get PDF_MAX_BYTES(): number { return this.uploadLimits.limits().pdf; }
  get IMAGE_MAX_BYTES(): number { return this.uploadLimits.limits().galleryImage; }
  get THUMB_MAX_BYTES(): number { return this.uploadLimits.limits().lessonThumbnail; }
  readonly quillModules = {
    toolbar: {
      container: [
        [{ header: [1, 2, 3, 4, 5, 6, false] }],
        [{ size: ['0.75em', false, '1.5em', '2.5em'] }],
        ['bold', 'italic', 'underline'],
        [{ color: [] }, { background: [] }],
        [{ list: 'ordered' }, { list: 'bullet' }],
        [{ align: [] }],
        ['blockquote', 'code-block'],
        ['link', 'image'],
        ['clean'],
      ],
      // LF40: the image button uploads the picture (it used to put it into the text as data:, lost on save).
      handlers: { image: () => this.pickTextImage() },
    },
    // LF40: dropped or pasted picture files are uploaded the same way.
    uploader: {
      mimetypes: TEXT_IMAGE_TYPES,
      handler: (range: { index: number }, files: File[]) => void this.uploadTextImages(files, range?.index),
    },
    // LF40: a pasted picture inside copied HTML (data: address) is uploaded too, never silently dropped.
    clipboard: {
      matchers: [['IMG', (node: HTMLImageElement, delta: unknown) => this.onPastedImage(node, delta)]],
    },
  };
  /** LF40: help text on the image button. */
  get textImageHelp(): string { return `Insert an image (JPG, PNG, WebP or GIF, up to ${formatBytes(this.IMAGE_MAX_BYTES)}). ${IMAGE_OPTIMISE_NOTE}`; }
  readonly imageOptimiseNote = IMAGE_OPTIMISE_NOTE; // LF67
  private textQuill: Quill | null = null;
  readonly textImageUploading = signal(false);

  /** LF40: keep the text editor and put the help text on its image button. */
  onTextEditorCreated(q: Quill): void {
    this.textQuill = q;
    installLinkBox(q); // LF46
    // LF47: say what each picker changes (both used to read "Normal").
    const bar = (q.getModule('toolbar') as { container: HTMLElement }).container;
    for (const [sel, hint] of [['.ql-picker.ql-header', 'Paragraph style'], ['.ql-picker.ql-size', 'Text size']]) {
      const picker = bar.querySelector(sel);
      picker?.setAttribute('title', hint);
      picker?.querySelector('.ql-picker-label')?.setAttribute('aria-label', hint);
    }
    const btn = (q.getModule('toolbar') as { container: HTMLElement }).container.querySelector('button.ql-image');
    if (btn) {
      btn.setAttribute('title', this.textImageHelp);
      btn.setAttribute('aria-label', this.textImageHelp);
    }
  }

  private pickTextImage(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = TEXT_IMAGE_TYPES.join(',');
    input.onchange = () => {
      if (input.files?.length) void this.uploadTextImages([...input.files]);
    };
    input.click();
  }

  /** Upload each picture and place it at the cursor (or `at`), then save. */
  async uploadTextImages(files: File[], at?: number): Promise<void> {
    const q = this.textQuill;
    if (!q || !files.length) return;
    for (const f of files) {
      if (!TEXT_IMAGE_TYPES.includes(f.type)) {
        this.error.set(`"${f.name}" is not a JPG, PNG, WebP or GIF image.`);
        continue;
      }
      if (!withinLimit(f, this.IMAGE_MAX_BYTES)) {
        this.error.set(tooLargeMessage(f, this.IMAGE_MAX_BYTES, 'This image'));
        continue;
      }
      this.textImageUploading.set(true);
      this.busyChange.emit(true);
      try {
        const { url } = await this.contentApi.uploadTextImage(this.lessonId, f, { ownMessage: true });
        const index = at ?? q.getSelection(true)?.index ?? q.getLength();
        q.insertEmbed(index, 'image', url, 'user');
        q.setSelection(index + 1, 0, 'silent');
        at = index + 1;
        this.error.set(null);
      } catch (err) {
        this.error.set(apiError(err).message ?? 'Could not upload the image. Please try again.');
      } finally {
        this.textImageUploading.set(false);
        this.busyChange.emit(false);
      }
    }
    setTimeout(() => void this.save()); // after Quill has updated the bound HTML
  }

  /** A pasted <img>: keep our own links; upload a data: picture; drop anything else. */
  private onPastedImage(node: HTMLImageElement, delta: unknown): unknown {
    const src = node.getAttribute('src') ?? '';
    if (src.startsWith('data:image/')) {
      void fetch(src)
        .then((r) => r.blob())
        .then((b) => this.uploadTextImages([new File([b], 'pasted-image', { type: b.type })]));
      return new Delta();
    }
    return delta;
  }
  readonly textBytes = computed(() => new TextEncoder().encode(this.html()).length);
  /** Label for the editor footer's "/ 5 MB" ceiling — bound, never hardcoded. */
  get textMaxLabel(): string { return formatBytes(this.TEXT_MAX_BYTES); }
  /** Human-readable current size: KB under 1 MB, else MB. */
  readonly textSizeLabel = computed(() => {
    const b = this.textBytes();
    return b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;
  });
  readonly textWords = computed(() => {
    const plain = this.html().replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/gi, ' ').trim();
    return plain ? plain.split(/\s+/).length : 0;
  });
  // youtube
  readonly youtubeUrl = signal('');
  readonly minWatch = signal<number | null>(null);
  readonly youtubeVideoId = signal<string | null>(null);
  readonly ytSaving = signal(false);
  readonly ytId = computed(() => this.extractYoutubeId(this.youtubeUrl()));
  ytThumb(): string | null {
    const id = this.ytId();
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
  }
  ytWatchUrl(): string {
    return `https://www.youtube.com/watch?v=${this.ytId()}`;
  }
  private extractYoutubeId(url: string): string | null {
    try {
      const u = new URL(url.trim());
      const host = u.hostname.replace(/^www\./, '');
      if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
      if (host === 'youtube.com' || host === 'm.youtube.com') {
        if (u.searchParams.get('v')) return u.searchParams.get('v');
        const parts = u.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'v'].includes(parts[0])) return parts[1] ?? null;
      }
      return null;
    } catch {
      return null;
    }
  }
  async saveYoutube(): Promise<void> {
    if (!this.ytId()) {
      if (this.youtubeUrl().trim()) this.error.set('Enter a valid YouTube URL (youtube.com/watch?v=… or youtu.be/…).');
      return;
    }
    this.ytSaving.set(true);
    this.error.set(null);
    try {
      const c = await this.contentApi.putYoutube(this.lessonId, await this.youtubePayload(), { ownMessage: true });
      this.youtubeVideoId.set(c.youtube_video_id);
      this.savedAt.set(Date.now());
      this.changed.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the YouTube link.');
    } finally {
      this.ytSaving.set(false);
    }
  }

  /** OP182: lengths read from YouTube's own player, by video id (one read per video per visit). */
  private readonly ytLengths = new Map<string, Promise<number | null>>();
  /** The link's save body, with the video's length when YouTube could tell it (DEC-222 answer 2a). */
  private async youtubePayload(): Promise<{ youtube_url: string; min_watch_percent: number | null; duration_seconds?: number }> {
    const id = this.ytId();
    let length: Promise<number | null> | undefined;
    if (id) {
      length = this.ytLengths.get(id) ?? readYoutubeLength(id);
      this.ytLengths.set(id, length);
    }
    const seconds = length ? await length : null;
    if (id && seconds == null) this.ytLengths.delete(id); // not known: the next save tries again
    return { youtube_url: this.youtubeUrl().trim(), min_watch_percent: this.minWatch(), ...(seconds ? { duration_seconds: seconds } : {}) };
  }

  clearYoutube(): void {
    this.youtubeUrl.set('');
    this.youtubeVideoId.set(null);
  }
  // external link
  readonly extUrl = signal('');
  /** OP184: the box holds only a label the admin typed; the default shows as the placeholder. */
  readonly buttonLabel = signal('');
  readonly DEFAULT_LINK_LABEL = DEFAULT_LINK_LABEL;
  readonly extDesc = signal('');
  readonly extSaving = signal(false);
  readonly extValid = computed(() => /^https?:\/\/.+/i.test(this.extUrl().trim()));
  readonly extDangerous = computed(() => /^(javascript|data|file|vbscript):/i.test(this.extUrl().trim()));
  extHost(): string {
    try {
      return new URL(this.extUrl().trim()).host;
    } catch {
      return this.extUrl().trim();
    }
  }
  async saveExternalLink(): Promise<void> {
    if (!this.extUrl().trim()) return;
    if (!this.extValid()) {
      this.error.set('Enter a valid http:// or https:// URL.');
      return;
    }
    this.extSaving.set(true);
    this.error.set(null);
    try {
      await this.contentApi.putExternalLink(this.lessonId, {
        external_url: this.extUrl().trim(),
        button_label: this.buttonLabel().trim() || DEFAULT_LINK_LABEL,
        short_description: this.extDesc().trim() || null,
      }, { ownMessage: true });
      this.savedAt.set(Date.now());
      this.changed.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the link.');
    } finally {
      this.extSaving.set(false);
    }
  }
  // video
  readonly videoUrl = signal<string | null>(null);
  readonly videoUploading = signal(false);
  readonly videoUploadPct = signal<number | null>(null);
  /** LF36: Bunny encode status for this lesson's video (one polling loop, real state). */
  readonly encode = new EncodeWatcher(
    () => this.contentApi.getVideoEncodeStatus(this.lessonId),
    // The iframe loaded Bunny's "Processing video" placeholder during transcode
    // and won't refresh itself — reload it now that the video is ready to play.
    (wasEncoding) => { if (wasEncoding) this.videoReloadKey.update((k) => k + 1); },
  );
  /** SW69: a video that fails while it is processed blocks publishing, and the admin saves nothing at that moment. */
  private wasEncodingVideo = false;
  private readonly reportEncodeEnd = effect(() => {
    const phase = this.videoEncodePhase();
    if (this.wasEncodingVideo && (phase === 'error' || phase === 'ready')) untracked(() => this.changed.emit());
    this.wasEncodingVideo = this.videoEncoding();
  });
  readonly videoEncodePhase = computed(() => this.encode.view().phase);
  readonly videoEncodePct = computed(() => this.encode.view().progress);
  /** Bunny is working on it: the player shows the overlay. */
  readonly videoEncoding = computed(() => ['queued', 'processing', 'check_failed'].includes(this.videoEncodePhase()));
  readonly videoIsEmbed = computed(() => (this.videoUrl() ?? '').includes('mediadelivery.net'));
  readonly videoSize = signal(0);
  readonly videoDuration = signal<number | null>(null);
  readonly videoQuality = signal<string | null>(null);
  readonly videoMinWatch = signal(90);
  // audio
  /** LF50: learners see gallery images in a 4:3 frame (cropped); tapping shows the whole image. */
  readonly galleryHelp = 'Learners see each image in a 4:3 frame, so the edges of wider or taller images are cut off. They can tap an image to see all of it. When you remove an image, its file is removed from storage after 7 days.';
  /** OP79: shown as a (?) next to Replace for video, audio and PDF. */
  readonly replaceRuleHelp = 'When you replace or remove a file, the old one is removed from storage after 7 days.';
  readonly audioUrl = signal<string | null>(null);
  readonly audioUploading = signal(false);
  readonly audioUploadPct = signal<number | null>(null);
  readonly audioName = signal('');
  readonly audioSize = signal(0);
  readonly audioFormat = signal('');
  readonly audioDuration = signal<number | null>(null);
  /** LF28: tell the builder the clip length whenever it is known (saved data or the player). */
  private readonly reportLength = effect(() => {
    const secs = this.contentType === 'video' ? this.videoDuration() : this.contentType === 'audio' ? this.audioDuration() : null;
    if (this.contentType === 'video' || this.contentType === 'audio') this.mediaLength.emit(secs && secs > 0 ? secs : null);
  });
  readonly audioMinListen = signal(90);
  /** Optional cover/thumbnail for the audio track (shown after upload). */
  readonly audioThumb = signal<string | null>(null);
  readonly audioThumbPreview = signal<string | null>(null);
  readonly audioThumbInfo = signal<string | null>(null);
  // deterministic decorative waveform bar heights (no real extraction)
  readonly waveBars = Array.from({ length: 56 }, (_, i) =>
    30 + Math.round(55 * Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23))),
  );
  // pdf
  readonly pdfUrl = signal<string | null>(null);
  readonly pdfName = signal('');
  /** The PDF preview window (LF31, DEC-77): the file is shown inside the app, never in a tab. */
  readonly pdfPreviewOpen = signal(false);
  /** A fresh signed link for the preview when the current one has run out (SEC61). */
  readonly renewPdfUrl = (): Promise<string | null> =>
    this.contentApi.getPdf(this.lessonId).then((c) => c?.pdf_url ?? null);
  readonly pdfSize = signal(0);
  readonly pdfPages = signal<number | null>(null);
  readonly pdfAutoComplete = signal(true);
  readonly pdfMinPages = signal(1);
  /** OP165: the rule is "the last page" (saved as null), so it follows a longer PDF uploaded later. */
  readonly pdfMinAll = signal(true);
  readonly pdfMinShown = computed(() => (this.pdfMinAll() ? (this.pdfPages() ?? 1) : this.pdfMinPages()));
  readonly pdfUploading = signal(false);
  readonly pdfUploadPct = signal<number | null>(null);

  // image gallery
  readonly galImages = signal<GalleryImage[]>([]);
  readonly galMinImages = signal(1);
  /** OP165: the rule is "every image" (saved as null), so it includes images added later. */
  readonly galMinAll = signal(true);
  readonly galMinShown = computed(() =>
    this.galMinAll() ? this.galImages().length : Math.min(this.galMinImages(), this.galImages().length),
  );
  readonly galMax = signal(50);
  readonly galUploading = signal(false);
  readonly galUploadPct = signal<number | null>(null);
  readonly galDims = signal<Record<string, string>>({});
  readonly galDragIndex = signal<number | null>(null);
  readonly galOverIndex = signal<number | null>(null);

  isEditable(): boolean {
    return ['text', 'youtube', 'external_link'].includes(this.contentType);
  }
  stubTitle(): string {
    return this.contentType === 'quiz' ? 'Quiz builder' : 'Media upload';
  }
  stubText(): string {
    return "This lesson type can't be edited here yet.";
  }

  /** The lesson's Completion switch is a lesson field (not per type), read with the lesson. */
  private async loadCompletion(lessonId: string): Promise<void> {
    this.completionLoaded.set(false);
    this.completeOnOpen.set(false);
    if (this.contentType === 'quiz') return;
    try {
      const l = await this.lessonsApi.get(lessonId, { ownMessage: true });
      if (lessonId !== this.lessonId) return; // another lesson was opened meanwhile
      this.completeOnOpen.set(!!l.complete_on_open);
      this.completionLoaded.set(true);
    } catch (err) {
      if (lessonId === this.lessonId) this.error.set(apiError(err).message ?? 'Could not load the completion rule.');
    }
  }

  /** Saves the switch at once; on a failed save it shows the saved value again and says so. */
  async setRuleOn(on: boolean, el: HTMLInputElement): Promise<void> {
    if (this.completionSaving()) return;
    const before = this.completeOnOpen();
    this.completeOnOpen.set(!on);
    this.completionSaving.set(true);
    this.error.set(null);
    try {
      await this.lessonsApi.update(this.lessonId, { complete_on_open: !on }, { ownMessage: true });
      this.savedAt.set(Date.now());
      this.changed.emit();
    } catch (err) {
      this.completeOnOpen.set(before);
      el.checked = !before;
      const why = apiError(err).message;
      this.error.set(`Could not update the completion rule.${why ? ` ${why}` : ''}`);
    } finally {
      this.completionSaving.set(false);
    }
  }

  async ngOnChanges(): Promise<void> {
    this.error.set(null);
    this.type.set(this.contentType);
    void this.loadCompletion(this.lessonId);
    this.savedAt.set(null);
    this.videoUrl.set(null);
    this.audioUrl.set(null);
    this.encode.stop();
    this.encode.view.set({ phase: 'idle', progress: 0 });
    if (this.contentType === 'video') {
      this.loading.set(true);
      try {
        const c = await this.contentApi.getVideo(this.lessonId).catch(() => null);
        this.videoUrl.set(c?.video_url ?? null);
        this.videoSize.set(c?.file_size_bytes ?? 0);
        this.videoDuration.set(c?.duration_seconds ?? null);
        this.videoMinWatch.set(c?.min_watch_percent && c.min_watch_percent > 0 ? c.min_watch_percent : 90);
        // A Bunny video may still be transcoding when re-opened — resume polling.
        if (this.videoIsEmbed()) this.encode.start(false);
      } finally {
        this.loading.set(false);
      }
      return;
    }
    if (this.contentType === 'audio') {
      this.loading.set(true);
      try {
        const c = await this.contentApi.getAudio(this.lessonId).catch(() => null);
        this.audioUrl.set(c?.audio_url ?? null);
        this.audioName.set(c?.file_name ?? '');
        this.audioSize.set(c?.file_size_bytes ?? 0);
        this.audioFormat.set(c?.file_format ?? '');
        this.audioDuration.set(c?.duration_seconds ?? null);
        this.audioMinListen.set(c?.min_listen_percent && c.min_listen_percent > 0 ? c.min_listen_percent : 90);
        this.audioThumb.set(c?.thumbnail_url ?? null);
        this.audioThumbPreview.set(null);
      } finally {
        this.loading.set(false);
      }
      return;
    }
    if (this.contentType === 'pdf') {
      this.pdfUrl.set(null);
      this.loading.set(true);
      try {
        const c = await this.contentApi.getPdf(this.lessonId).catch(() => null);
        if (c) {
          this.pdfUrl.set(c.pdf_url);
          this.pdfName.set(c.file_name);
          this.pdfSize.set(c.file_size_bytes);
          this.pdfPages.set(c.page_count);
          this.pdfAutoComplete.set(c.auto_complete_on_last_page);
          this.pdfMinAll.set(!c.min_pages_read);
          this.pdfMinPages.set(c.min_pages_read || (c.page_count ?? 1));
        }
      } finally {
        this.loading.set(false);
      }
      return;
    }
    if (this.contentType === 'image_gallery') {
      this.loading.set(true);
      try {
        const c = await this.contentApi.getGallery(this.lessonId).catch(() => null);
        this.galImages.set(c?.images ?? []);
        this.galMax.set(c?.max_images ?? 50);
        this.galMinAll.set(!c?.min_images_viewed);
        this.galMinImages.set(c?.min_images_viewed || c?.image_count || 1);
      } finally {
        this.loading.set(false);
      }
      return;
    }
    if (!this.isEditable()) return;
    this.loading.set(true);
    try {
      if (this.contentType === 'text') {
        const c = await this.contentApi.getText(this.lessonId);
        this.html.set(c.content_html ?? ''); // Quill binds via [ngModel]
      } else if (this.contentType === 'youtube') {
        const c = await this.contentApi.getYoutube(this.lessonId).catch(() => null);
        this.youtubeUrl.set(c?.youtube_url ?? '');
        this.minWatch.set(c?.min_watch_percent || 90); // OP165: the standard 90% when none is saved
        this.youtubeVideoId.set(c?.youtube_video_id ?? null);
      } else if (this.contentType === 'external_link') {
        const c = await this.contentApi.getExternalLink(this.lessonId).catch(() => null);
        this.extUrl.set(c?.external_url ?? '');
        // A label equal to the default opens as an empty box, so typing never appends to it.
        const label = c?.button_label ?? '';
        this.buttonLabel.set(label === DEFAULT_LINK_LABEL ? '' : label);
        this.extDesc.set(c?.short_description ?? '');
      }
    } catch {
      /* content may not exist yet — fine */
    } finally {
      this.loading.set(false);
    }
  }

  async onVideoSelected(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      this.rejectType('Only video files can be uploaded to a video lesson.');
      return;
    }
    if (!this.withinSize(file, this.VIDEO_MAX_BYTES, 'This video')) return;
    if (!(await this.roomFor(file.size))) return;
    this.videoUploading.set(true);
    this.videoUploadPct.set(null);
    this.error.set(null);
    try {
      // Prefer direct browser → Bunny Stream upload (TUS). Falls back to a
      // multipart upload through the API when Stream isn't configured.
      let ticket = null;
      try {
        ticket = await this.contentApi.getVideoTusTicket(this.lessonId, file.size, file.type);
      } catch (err) {
        // Only a server without Bunny Stream uses the upload through the API; any other
        // refusal (storage full, over the limit, wrong type) is final (BP-1.8, LF72).
        if (apiError(err).code !== 'stream_not_configured') throw err;
        ticket = null;
      }

      if (ticket) {
        await this.uploadToBunnyStream(file, ticket);
        const c = await this.contentApi.finalizeVideo(this.lessonId, ticket.video_id, file.size, { ownMessage: true });
        this.videoUrl.set(c.video_url);
        this.videoSize.set(c.file_size_bytes);
        this.videoMinWatch.set(c.min_watch_percent > 0 ? c.min_watch_percent : 90);
        this.encode.start(true); // show Bunny transcode progress
      } else {
        const c = await this.contentApi.uploadVideo(this.lessonId, file, { ownMessage: true });
        this.videoUrl.set(c.video_url);
        this.videoSize.set(c.file_size_bytes);
        this.videoMinWatch.set(c.min_watch_percent > 0 ? c.min_watch_percent : 90);
      }
      this.savedAt.set(Date.now());
      this.changed.emit();
      const mins = await this.readDurationMinutes(file, 'video');
      if (mins) this.durationDetected.emit(mins);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not upload the video.');
    } finally {
      this.videoUploading.set(false);
      this.videoUploadPct.set(null);
    }
  }

  /** Resumable direct upload of the file bytes to Bunny Stream via TUS. */
  private uploadToBunnyStream(file: File, ticket: import('../../../core/api/course.types').TusTicket): Promise<void> {
    return new Promise((resolve, reject) => {
      const upload = new tus.Upload(file, {
        endpoint: ticket.endpoint,
        retryDelays: [0, 1000, 3000, 5000],
        headers: {
          AuthorizationSignature: ticket.signature,
          AuthorizationExpire: String(ticket.expiration),
          VideoId: ticket.video_id,
          LibraryId: ticket.library_id,
        },
        metadata: { filetype: file.type, title: file.name },
        onError: (err) => reject(err),
        onProgress: (sent, total) =>
          this.videoUploadPct.set(total ? Math.round((sent / total) * 100) : null),
        onSuccess: () => resolve(),
      });
      upload.start();
    });
  }

  /** LF36 "Check again": a fresh round of status checks after a failed check or the time limit. */
  checkEncodeAgain(): void {
    this.encode.start(false);
  }

  ngOnDestroy(): void {
    this.encode.stop(); // no polling after the editor closes
  }
  /** Read duration + resolution from the player once metadata loads (no transcoding). */
  onVideoMeta(ev: Event): void {
    const v = ev.target as HTMLVideoElement;
    if (isFinite(v.duration)) this.videoDuration.set(Math.round(v.duration));
    const h = v.videoHeight;
    if (h) {
      const q = h <= 360 ? '360p' : h <= 480 ? '480p' : h <= 720 ? '720p' : h <= 1080 ? '1080p' : `${h}p`;
      this.videoQuality.set(q);
    }
  }
  fmtDuration(sec: number | null): string {
    if (!sec) return '—';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m ? `${m} min ${s} s` : `${s} s`;
  }
  videoFormat(): string {
    const url = this.videoUrl() ?? '';
    const ext = url.split('.').pop()?.toUpperCase() ?? '';
    return /^(MP4|WEBM|MOV|MKV|OGG)$/.test(ext) ? ext : 'Video';
  }

  async onMinWatch(value: number): Promise<void> {
    this.videoMinWatch.set(value);
    try {
      await this.contentApi.updateVideo(this.lessonId, value, { ownMessage: true });
      this.savedAt.set(Date.now());
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not update the watch requirement.');
    }
  }


  async onAudioSelected(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      this.rejectType('Only audio files (MP3 or M4A) can be uploaded to an audio lesson.');
      return;
    }
    if (!this.withinSize(file, this.AUDIO_MAX_BYTES, 'This audio file')) return;
    if (!(await this.roomFor(file.size))) return;
    this.audioUploading.set(true);
    this.audioUploadPct.set(null);
    this.error.set(null);
    try {
      const c = await this.contentApi.uploadAudio(this.lessonId, file, (p) => this.audioUploadPct.set(p), { ownMessage: true });
      this.audioUrl.set(c.audio_url);
      this.audioName.set(c.file_name);
      this.audioSize.set(c.file_size_bytes);
      this.audioFormat.set(c.file_format);
      this.audioMinListen.set(c.min_listen_percent > 0 ? c.min_listen_percent : 90);
      this.audioThumb.set(c.thumbnail_url ?? null);
      this.audioThumbPreview.set(null);
      this.audioThumbInfo.set(null);
      this.savedAt.set(Date.now());
      this.changed.emit();
      const mins = await this.readDurationMinutes(file, 'audio');
      if (mins) this.durationDetected.emit(mins);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not upload the audio.');
    } finally {
      this.audioUploading.set(false);
      this.audioUploadPct.set(null);
    }
  }
  onAudioMeta(ev: Event): void {
    const a = ev.target as HTMLAudioElement;
    if (isFinite(a.duration)) this.audioDuration.set(Math.round(a.duration));
  }
  async onAudioMinListen(value: number): Promise<void> {
    this.audioMinListen.set(value);
    try {
      await this.contentApi.updateAudio(this.lessonId, value, { ownMessage: true });
      this.savedAt.set(Date.now());
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not update the listen requirement.');
    }
  }

  /** Optional cover/thumbnail for the audio track — uploaded after the audio itself. */
  onAudioThumbSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      this.audioThumbInfo.set('Please choose a PNG, JPG, or WebP image.');
      return;
    }
    if (!withinLimit(file, this.THUMB_MAX_BYTES)) {
      this.audioThumbInfo.set(tooLargeMessage(file, this.THUMB_MAX_BYTES, 'The thumbnail'));
      return;
    }
    this.audioThumbPreview.set(URL.createObjectURL(file));
    this.audioThumbInfo.set('Uploading…');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string;
        const c = await this.contentApi.updateAudioThumbnail(this.lessonId, dataUrl, { ownMessage: true });
        this.audioThumb.set(c.thumbnail_url ?? dataUrl);
        this.audioThumbInfo.set(null);
        this.savedAt.set(Date.now());
      } catch (err) {
        this.audioThumbInfo.set(apiError(err).message ?? 'Could not save the thumbnail.');
      }
    };
    reader.readAsDataURL(file);
  }
  async removeAudioThumb(): Promise<void> {
    this.audioThumbPreview.set(null);
    try {
      await this.contentApi.updateAudioThumbnail(this.lessonId, null, { ownMessage: true });
      this.audioThumb.set(null);
      this.savedAt.set(Date.now());
    } catch (err) {
      this.audioThumbInfo.set(apiError(err).message ?? 'Could not remove the thumbnail.');
    }
  }


  async onGallerySelected(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) {
      if (files.length) this.rejectType('Only image files (JPG, PNG, WebP, GIF) can be added to a gallery.');
      return;
    }
    // warn if some (but not all) picked files were non-images
    if (imgs.length < files.length) {
      this.toast.add({
        severity: 'warn',
        summary: 'Some files skipped',
        detail: `${files.length - imgs.length} non-image file(s) were ignored.`,
        life: 4000,
      });
    }

    // Per-image size cap (the API rejects the whole batch if one file is over).
    const oversized = imgs.filter((f) => f.size > this.IMAGE_MAX_BYTES);
    const sized = imgs.filter((f) => f.size <= this.IMAGE_MAX_BYTES);
    if (oversized.length) {
      const names = oversized.map((f) => `${f.name} (${this.fmtSize(f.size)})`).join(', ');
      this.rejectSize(
        `${oversized.length} image(s) are over the ${this.fmtSize(this.IMAGE_MAX_BYTES)} limit and were skipped: ${names}`,
      );
    }
    if (!sized.length) return;

    // Gallery capacity — the API caps the total, so stop before uploading past it.
    const room = Math.max(0, this.galMax() - this.galImages().length);
    if (room <= 0) {
      this.rejectSize(`This gallery already holds the maximum of ${this.galMax()} images.`);
      return;
    }
    const queued = sized.slice(0, room);
    if (!(await this.roomFor(queued.reduce((sum, f) => sum + f.size, 0)))) return;
    if (queued.length < sized.length) {
      this.toast.add({
        severity: 'warn',
        summary: 'Gallery full',
        detail: `Only ${room} more image(s) fit (max ${this.galMax()}). ${sized.length - room} were skipped.`,
        life: 5000,
      });
    }

    this.galUploading.set(true);
    this.galUploadPct.set(0);
    this.error.set(null);
    try {
      // The backend accepts a bounded number of files per request, so upload in
      // sequential batches and report combined progress across all of them.
      const BATCH = this.uploadLimits.limits().galleryFiles;
      const total = queued.length;
      let done = 0;
      let latest = null as Awaited<ReturnType<typeof this.contentApi.uploadGallery>> | null;
      for (let i = 0; i < total; i += BATCH) {
        const batch = queued.slice(i, i + BATCH);
        latest = await this.contentApi.uploadGallery(this.lessonId, batch, (p) =>
          this.galUploadPct.set(Math.round(((done + (p / 100) * batch.length) / total) * 100)),
          { ownMessage: true },
        );
        done += batch.length;
        this.galUploadPct.set(Math.round((done / total) * 100));
      }
      if (latest) {
        this.galImages.set(latest.images);
        this.galMax.set(latest.max_images);
      }
      this.savedAt.set(Date.now());
      this.changed.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not upload the images.');
    } finally {
      this.galUploading.set(false);
      this.galUploadPct.set(null);
    }
  }
  async removeGalleryImage(id: string): Promise<void> {
    try {
      const c = await this.contentApi.removeGalleryImage(this.lessonId, id, { ownMessage: true });
      this.galImages.set(c.images);
      this.changed.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not remove the image.');
    }
  }

  /** While dragging: show the slider's number. */
  galMinInput(value: number): void {
    this.galMinImages.set(Number(value));
    this.galMinAll.set(false);
  }
  /** OP165: the slider at every image saves "all" (null), which then includes images added later. */
  async onGalMinImages(value: number): Promise<void> {
    const v = Number(value);
    const all = v >= this.galImages().length;
    this.galMinImages.set(v);
    this.galMinAll.set(all);
    await this.saveGalCompletion(all ? null : v);
  }
  private async saveGalCompletion(minImagesViewed: number | null): Promise<void> {
    try {
      await this.contentApi.updateGalleryCompletion(this.lessonId, minImagesViewed, { ownMessage: true });
      this.savedAt.set(Date.now());
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not update the completion rule.');
    }
  }
  onGalImgLoad(id: string, ev: Event): void {
    const el = ev.target as HTMLImageElement;
    if (el.naturalWidth)
      this.galDims.update((d) => ({ ...d, [id]: `${el.naturalWidth} × ${el.naturalHeight}` }));
  }
  galDragStart(i: number): void {
    if (this.readOnly) return; // OP219
    this.galDragIndex.set(i);
  }
  galDragOver(i: number, ev: DragEvent): void {
    ev.preventDefault();
    this.galOverIndex.set(i);
  }
  galDragEnd(): void {
    this.galDragIndex.set(null);
    this.galOverIndex.set(null);
  }
  async galDrop(to: number): Promise<void> {
    const from = this.galDragIndex();
    this.galDragIndex.set(null);
    this.galOverIndex.set(null);
    if (from === null || from === to) return;
    const arr = [...this.galImages()];
    const [moved] = arr.splice(from, 1);
    arr.splice(to, 0, moved);
    arr.forEach((im, idx) => (im.sort_order = idx));
    this.galImages.set(arr);
    try {
      await this.contentApi.reorderGallery(this.lessonId, arr.map((a) => a.id), { ownMessage: true });
      this.savedAt.set(Date.now());
      this.changed.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not reorder the images.');
    }
  }
  async saveCaption(img: GalleryImage, caption: string): Promise<void> {
    const next = caption.trim();
    if ((img.caption ?? '') === next) return;
    try {
      await this.contentApi.updateGalleryImage(this.lessonId, img.id, next || null, { ownMessage: true });
      img.caption = next || null;
      this.savedAt.set(Date.now());
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the caption.');
    }
  }

  async onPdfSelected(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') {
      this.rejectType('Only PDF files can be uploaded to a PDF lesson.');
      return;
    }
    if (!this.withinSize(file, this.PDF_MAX_BYTES, 'This PDF')) return;
    if (!(await this.roomFor(file.size))) return;
    this.pdfUploading.set(true);
    this.pdfUploadPct.set(null);
    this.error.set(null);
    try {
      const c = await this.contentApi.uploadPdf(this.lessonId, file, (p) => this.pdfUploadPct.set(p), { ownMessage: true });
      this.pdfUrl.set(c.pdf_url);
      this.pdfName.set(c.file_name);
      this.pdfSize.set(c.file_size_bytes);
      this.pdfPages.set(c.page_count);
      this.pdfAutoComplete.set(c.auto_complete_on_last_page);
      this.pdfMinAll.set(!c.min_pages_read);
      this.pdfMinPages.set(c.min_pages_read || (c.page_count ?? 1));
      this.savedAt.set(Date.now());
      this.changed.emit();
      // Auto-fill the lesson's estimated time from the page-count read estimate (≈1.2 min/page),
      // same as video/audio duration. onMediaDuration only fills when the field is still empty.
      if (c.page_count) this.durationDetected.emit(Math.max(1, Math.round(c.page_count * 1.2)));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not upload the PDF.');
    } finally {
      this.pdfUploading.set(false);
      this.pdfUploadPct.set(null);
    }
  }
  /** While dragging: show the slider's number. */
  pdfMinInput(value: number): void {
    this.pdfMinPages.set(Number(value));
    this.pdfMinAll.set(false);
  }
  /** OP165: the slider at the last page saves "all" (null), which then follows a longer PDF. */
  async onPdfMinPages(value: number): Promise<void> {
    const v = Number(value);
    const all = v >= (this.pdfPages() ?? 1);
    this.pdfMinPages.set(v);
    this.pdfMinAll.set(all);
    await this.savePdfCompletion(all ? null : v);
  }
  private async savePdfCompletion(minPagesRead: number | null): Promise<void> {
    try {
      await this.contentApi.updatePdf(this.lessonId, this.pdfAutoComplete(), minPagesRead, { ownMessage: true });
      this.savedAt.set(Date.now());
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not update the completion rule.');
    }
  }
  fmtSize(bytes: number): string {
    return formatBytes(bytes);
  }
  pdfHeading(): string {
    return this.pdfName().replace(/\.[^.]+$/, '') || 'Document';
  }
  pdfReadTime(): string {
    const p = this.pdfPages();
    return p ? `~ ${Math.max(1, Math.round(p * 1.2))} min` : '—';
  }

  // ---- rich-text editor (contenteditable) ----
  exec(command: string, value?: string): void {
    document.execCommand(command, false, value);
    this.syncHtml();
    this.rteCanvas?.nativeElement.focus();
  }
  readonly headingSel = signal('P');
  readonly headingOptions = [
    { label: 'Paragraph', value: 'P' },
    { label: 'Heading 1', value: 'H1' },
    { label: 'Heading 2', value: 'H2' },
    { label: 'Heading 3', value: 'H3' },
    { label: 'Heading 4', value: 'H4' },
    { label: 'Heading 5', value: 'H5' },
    { label: 'Heading 6', value: 'H6' },
  ];
  onHeading(value: string): void {
    this.exec('formatBlock', value);
    this.headingSel.set('P'); // reset — it's a command, not a bound style
  }
  insertLink(): void {
    const url = window.prompt('Link URL', 'https://');
    if (url) this.exec('createLink', url);
  }
  insertImage(): void {
    const url = window.prompt('Image URL', 'https://');
    if (url) this.exec('insertImage', url);
  }
  syncHtml(): void {
    if (this.rteCanvas) this.html.set(this.rteCanvas.nativeElement.innerHTML);
  }
  /** Stop pasted images becoming base64 (which blows the 5 MB limit). */
  onPaste(ev: ClipboardEvent): void {
    const items = ev.clipboardData?.items ? Array.from(ev.clipboardData.items) : [];
    if (items.some((it) => it.kind === 'file' && it.type.startsWith('image/'))) {
      ev.preventDefault();
      this.error.set('Pasting image files isn’t supported — use the Image button with a URL instead.');
      return;
    }
    // After an HTML paste settles, strip any embedded base64 images.
    setTimeout(() => {
      const el = this.rteCanvas?.nativeElement;
      if (!el) return;
      const dataImgs = el.querySelectorAll('img[src^="data:"]');
      if (dataImgs.length) {
        dataImgs.forEach((i) => i.remove());
        this.error.set('Removed pasted inline image(s) — add images with the Image button (URL) instead.');
      }
      this.syncHtml();
    }, 0);
  }

  async save(): Promise<void> {
    // Guard the text size client-side so we surface a clear message instead of a
    // failed request (the backend rejects content over 5 MB). Pasted images embed
    // as base64 and are the usual cause — use the Image button with a URL instead.
    if (this.contentType === 'text' && this.textBytes() > this.TEXT_MAX_BYTES) {
      this.error.set(
        `Content is ${this.textSizeLabel()} — over the ${this.textMaxLabel} limit. ` +
          `Shorten the text, then save. (Images added with the image button do not count here.)`,
      );
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.contentType === 'text') {
        await this.contentApi.updateText(this.lessonId, {
          content_html: this.html(),
        }, { ownMessage: true });
      } else if (this.contentType === 'youtube') {
        const c = await this.contentApi.putYoutube(this.lessonId, await this.youtubePayload(), { ownMessage: true });
        this.youtubeVideoId.set(c.youtube_video_id);
      } else if (this.contentType === 'external_link') {
        await this.contentApi.putExternalLink(this.lessonId, {
          external_url: this.extUrl().trim(),
          button_label: this.buttonLabel().trim() || DEFAULT_LINK_LABEL,
          short_description: this.extDesc().trim() || null,
        }, { ownMessage: true });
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
