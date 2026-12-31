// SW69: every save and removal in a lesson, of every type, is reported to the course builder ("N to go").
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { LessonContentApiService } from '../../../core/api/lesson-content.api.service';
import { LessonsApiService } from '../../../core/api/lessons.api.service';
import { LessonContentType } from '../../../core/api/course.types';
import { AuthService } from '../../../core/auth/auth.service';
import { UploadLimitsStore } from '../../../core/upload/upload-limits.store';
import { CourseChanges } from '../course-changes';
import { LessonEditorComponent } from './lesson-editor.component';

const file = (name: string, type: string) => ({ target: { files: [new File(['x'], name, { type })], value: '' } }) as unknown as Event;
const image = (id: string) => ({ id, sort_order: 0 });

describe('Lesson saves reach the builder (SW69)', () => {
  const content = {
    updateText: async () => ({}),
    putYoutube: async () => ({ youtube_video_id: 'abc' }),
    putExternalLink: async () => ({}),
    getVideoTusTicket: async () => Promise.reject({ code: 'stream_not_configured' }),
    uploadVideo: async () => ({ video_url: 'v', file_size_bytes: 1, min_watch_percent: 90 }),
    uploadAudio: async () => ({ audio_url: 'a', file_name: 'a', file_size_bytes: 1, file_format: 'mp3', min_listen_percent: 90 }),
    uploadPdf: async () => ({ pdf_url: 'p', file_name: 'p', file_size_bytes: 1, page_count: 1 }),
    uploadGallery: async () => ({ images: [image('i1')], max_images: 10 }),
    removeGalleryImage: async () => ({ images: [] }),
  };

  function editor(type: LessonContentType) {
    TestBed.configureTestingModule({
      imports: [LessonEditorComponent],
      providers: [
        MessageService,
        { provide: LessonContentApiService, useValue: content },
        { provide: LessonsApiService, useValue: { get: async () => ({}) } },
        { provide: AuthService, useValue: { workspace: () => null, refreshWorkspace: async () => undefined } },
      ],
    }).overrideComponent(LessonEditorComponent, { set: { template: '', imports: [] } });
    TestBed.inject(UploadLimitsStore);
    const cmp = TestBed.createComponent(LessonEditorComponent).componentInstance;
    cmp.lessonId = 'l1';
    cmp.contentType = type;
    // The media length is read by a real player, which the test browser does not have.
    vi.spyOn(cmp as unknown as { readDurationMinutes: () => Promise<null> }, 'readDurationMinutes').mockResolvedValue(null);
    vi.spyOn(cmp as unknown as { youtubePayload: () => Promise<object> }, 'youtubePayload').mockResolvedValue({});
    vi.spyOn(cmp as unknown as { roomFor: () => Promise<boolean> }, 'roomFor').mockResolvedValue(true);
    const seen = vi.fn();
    TestBed.inject(CourseChanges).saved$.subscribe(seen);
    return { cmp, seen };
  }
  afterEach(() => TestBed.resetTestingModule());

  const cases: [string, LessonContentType, (c: LessonEditorComponent) => Promise<void>][] = [
    ['text', 'text', (c) => c.save()],
    ['YouTube', 'youtube', (c) => (c.youtubeUrl.set('https://youtu.be/abcdefghijk'), c.saveYoutube())],
    ['link', 'external_link', (c) => (c.extUrl.set('https://example.org'), c.saveExternalLink())],
    ['video', 'video', (c) => c.onVideoSelected(file('v.mp4', 'video/mp4'))],
    ['audio', 'audio', (c) => c.onAudioSelected(file('a.mp3', 'audio/mpeg'))],
    ['PDF', 'pdf', (c) => c.onPdfSelected(file('p.pdf', 'application/pdf'))],
    ['gallery', 'image_gallery', (c) => c.onGallerySelected(file('i.png', 'image/png'))],
    ['gallery image removed', 'image_gallery', (c) => c.removeGalleryImage('i1')],
  ];
  for (const [name, type, act] of cases)
    it(`SW69-10 ${name}: the save is reported once`, async () => {
      const { cmp, seen } = editor(type);
      await act(cmp);
      expect(cmp.error()).toBeNull();
      expect(seen).toHaveBeenCalledTimes(1);
    });

  it('SW69-11 video: a processing that ends in an error is reported, a lesson that opens with an old error is not', () => {
    const { cmp, seen } = editor('video');
    cmp.encode.view.set({ phase: 'error', progress: 0 });
    TestBed.tick();
    expect(seen).not.toHaveBeenCalled();
    cmp.encode.view.set({ phase: 'processing', progress: 40 });
    TestBed.tick();
    cmp.encode.view.set({ phase: 'error', progress: 40 });
    TestBed.tick();
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
