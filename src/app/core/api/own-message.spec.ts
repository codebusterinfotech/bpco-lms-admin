// OP213 (user 2026-12-10, a): the builder, the lesson editor and the quiz editor show their own red
// message when a save is refused, so those calls skip the global toast (one message, not two).
// Other callers keep the toast. The toast titles for 409 and 400 are plain words.
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { CoursesApiService } from './courses.api.service';
import { errorInterceptor } from './error.interceptor';
import { LessonContentApiService } from './lesson-content.api.service';
import { LessonsApiService } from './lessons.api.service';
import { ModulesApiService } from './modules.api.service';
import { QuizApiService } from './quiz.api.service';
import { SKIP_ERROR_TOAST } from './skip-error-toast';

interface Own { ownMessage?: boolean }
type Call = (o: Own) => Promise<unknown>;

describe('Own message instead of the global toast (OP213)', () => {
  let http: HttpTestingController;
  const file = () => new File(['x'], 'x.pdf', { type: 'application/pdf' });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const calls = (): Record<string, Call> => {
    const c = TestBed.inject(LessonContentApiService);
    const l = TestBed.inject(LessonsApiService);
    const m = TestBed.inject(ModulesApiService);
    const co = TestBed.inject(CoursesApiService);
    const q = TestBed.inject(QuizApiService);
    return {
      'content.updateText': (o) => c.updateText('L', { content_html: '<p>x</p>' }, o),
      'content.putYoutube': (o) => c.putYoutube('L', { youtube_url: 'https://youtu.be/abcdefghijk' }, o),
      'content.putExternalLink': (o) => c.putExternalLink('L', { external_url: 'https://example.com' }, o),
      'content.uploadVideo': (o) => c.uploadVideo('L', file(), o),
      'content.updateVideo': (o) => c.updateVideo('L', 90, o),
      'content.finalizeVideo': (o) => c.finalizeVideo('L', 'v', 1, o),
      'content.uploadAudio': (o) => c.uploadAudio('L', file(), undefined, o),
      'content.updateAudio': (o) => c.updateAudio('L', 90, o),
      'content.updateAudioThumbnail': (o) => c.updateAudioThumbnail('L', null, o),
      'content.uploadTextImage': (o) => c.uploadTextImage('L', file(), o),
      'content.uploadPdf': (o) => c.uploadPdf('L', file(), undefined, o),
      'content.updatePdf': (o) => c.updatePdf('L', true, 2, o),
      'content.uploadGallery': (o) => c.uploadGallery('L', [file()], undefined, o),
      'content.reorderGallery': (o) => c.reorderGallery('L', ['a'], o),
      'content.updateGalleryCompletion': (o) => c.updateGalleryCompletion('L', 1, o),
      'content.updateGalleryImage': (o) => c.updateGalleryImage('L', 'i', 'cap', o),
      'content.removeGalleryImage': (o) => c.removeGalleryImage('L', 'i', o),
      'lessons.get': (o) => l.get('L', o),
      'lessons.create': (o) => l.create('M', { title: 'x', content_type: 'text' }, o),
      'lessons.update': (o) => l.update('L', { title: 'x' }, o),
      'lessons.remove': (o) => l.remove('L', false, o),
      'lessons.reorder': (o) => l.reorder('M', ['L'], o),
      'modules.create': (o) => m.create('C', { title: 'x' }, o),
      'modules.update': (o) => m.update('M', { title: 'x' }, o),
      'modules.remove': (o) => m.remove('M', o),
      'modules.reorder': (o) => m.reorder('C', ['M'], o),
      'courses.update': (o) => co.update('C', { title: 'x' }, o),
      'courses.publish': (o) => co.publish('C', o),
      'quiz.getForLesson': (o) => q.getForLesson('L', o),
      'quiz.updateConfig': (o) => q.updateConfig('Q', {}, o),
      'quiz.applyToCourse': (o) => q.applyToCourse('Q', o),
      'quiz.addQuestion': (o) => q.addQuestion('Q', {} as never, o),
      'quiz.updateQuestion': (o) => q.updateQuestion('Q', 'x', {} as never, o),
      'quiz.deleteQuestion': (o) => q.deleteQuestion('Q', 'x', o),
      'quiz.reorderQuestions': (o) => q.reorderQuestions('Q', ['x'], o),
    };
  };

  /** Starts the call, reads the request's skip flag, answers it. */
  const skipFlag = async (call: Call, o: Own): Promise<boolean> => {
    const done = call(o).catch(() => undefined);
    const [req] = http.match(() => true);
    const flag = req.request.context.get(SKIP_ERROR_TOAST);
    req.flush({});
    await done;
    return flag;
  };

  it('OP213-U1 every builder, lesson editor and quiz editor call skips the toast only when asked', async () => {
    for (const [name, call] of Object.entries(calls())) {
      expect({ name, flag: await skipFlag(call, { ownMessage: true }) }).toEqual({ name, flag: true });
      expect({ name, flag: await skipFlag(call, {}) }).toEqual({ name, flag: false });
    }
  });

  it('OP213-U2 toast titles: 409 "Can\'t do this", 400 "Please check the details"; others unchanged', async () => {
    TestBed.resetTestingModule();
    const add = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: MessageService, useValue: { add } },
        { provide: Router, useValue: { url: '/', navigate: vi.fn() } },
        { provide: AuthService, useValue: { clearSession: vi.fn() } },
      ],
    });
    const client = TestBed.inject(HttpClient);
    const ctl = TestBed.inject(HttpTestingController);
    const titleFor = async (status: number) => {
      add.mockClear();
      const p = firstValueFrom(client.get('/api/v1/admin/x')).catch(() => undefined);
      ctl.expectOne('/api/v1/admin/x').flush({ error: { code: 'x', message: 'Why.' } }, { status, statusText: 'x' });
      await p;
      return add.mock.calls[0]?.[0]?.summary;
    };
    expect(await titleFor(409)).toBe("Can't do this");
    expect(await titleFor(400)).toBe('Please check the details');
    expect(await titleFor(404)).toBe('Not found');
    expect(await titleFor(500)).toBe('Something went wrong');
    ctl.verify();
  });
});
