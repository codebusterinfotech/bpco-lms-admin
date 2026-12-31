// SW69: the "N to go" on the Publish button follows every saved change, without a reload.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CoursesApiService } from '../../../core/api/courses.api.service';
import { LessonsApiService } from '../../../core/api/lessons.api.service';
import { ModulesApiService } from '../../../core/api/modules.api.service';
import { QuizApiService } from '../../../core/api/quiz.api.service';
import { AuthService } from '../../../core/auth/auth.service';
import { CourseChanges } from '../course-changes';
import { QuizEditorComponent } from '../quiz-editor/quiz-editor.component';
import { CourseBuilderComponent } from './course-builder.component';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const readiness = (toGo: number) => ({
  ready: toGo === 0, blocking_issues: [], warnings: [],
  checklist: [{ title: 'Assessments', gates: Array.from({ length: 2 }, (_, i) => ({ label: `g${i}`, status: i < toGo ? 'fail' : 'pass' })) }],
});

describe('Publish button count (SW69)', () => {
  afterEach(() => TestBed.resetTestingModule());

  async function builder(publishReadiness: ReturnType<typeof vi.fn>) {
    const course = { id: 'c1', title: 'C', short_description: 's', full_description: '', status: 'draft' };
    TestBed.configureTestingModule({
      imports: [CourseBuilderComponent],
      providers: [
        provideRouter([]), ConfirmationService, MessageService,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'c1' }, queryParamMap: { get: () => null } } } },
        { provide: CoursesApiService, useValue: { tree: async () => ({ course, modules: [] }), publishReadiness, listCollaborators: async () => ({ collaborators: [] }), get: async () => ({ ...course, title: 'From server' }) } },
        { provide: ModulesApiService, useValue: {} }, { provide: LessonsApiService, useValue: {} },
        { provide: AuthService, useValue: { currentUser: () => null, user: () => null, workspace: () => null, hasRole: () => true } },
      ],
    }).overrideComponent(CourseBuilderComponent, { set: { template: '', imports: [] } });
    const cmp = TestBed.createComponent(CourseBuilderComponent).componentInstance;
    await cmp.ngOnInit();
    await tick();
    return cmp;
  }

  it('SW69-5 a save in a lesson updates the count down, and up again after something is taken away', async () => {
    let toGo = 1;
    const cmp = await builder(vi.fn(async () => readiness(toGo)));
    expect(cmp.blockingCount()).toBe(1);
    const changes = TestBed.inject(CourseChanges);
    toGo = 0;
    changes.emit();
    await tick();
    expect(cmp.blockingCount()).toBe(0);
    toGo = 2;
    changes.emit();
    await tick();
    expect(cmp.blockingCount()).toBe(2);
  });

  it('SW69-6 a slow older answer does not put an old count back', async () => {
    const answers: ((r: unknown) => void)[] = [];
    let first = true;
    const cmp = await builder(vi.fn(() => (first ? ((first = false), Promise.resolve(readiness(1))) : new Promise((r) => answers.push(r)))));
    const changes = TestBed.inject(CourseChanges);
    const before = answers.length;
    changes.emit();
    changes.emit();
    answers[before + 1](readiness(0));
    await tick();
    answers[before](readiness(1));
    await tick();
    expect(cmp.blockingCount()).toBe(0);
  });

  it('SW69-7 a late save of a lesson does not replace a course title being typed', async () => {
    const cmp = await builder(vi.fn(async () => readiness(0)));
    await cmp.selectBasics();
    cmp.bTitle.set('Being typed');
    TestBed.inject(CourseChanges).emit();
    await tick();
    expect(cmp.bTitle()).toBe('Being typed');
  });

  it('SW69-8 the quiz editor reports a question saved, deleted, and saved while leaving the lesson', async () => {
    const q = { id: 'q1', question_type: 'single_choice', question_text: 'Q', explanation: null, points: 1, partial_credit_enabled: false, sort_order: 0, options: [{ id: 'a', option_text: 'A', is_correct: true, sort_order: 0 }, { id: 'b', option_text: 'B', is_correct: false, sort_order: 1 }] };
    const quiz = { id: 'z1', lesson_id: 'l1', title: 'Quiz', questions: [q] };
    const api = { getForLesson: vi.fn(async () => quiz), updateQuestion: vi.fn(async () => quiz), deleteQuestion: vi.fn(async () => ({ ...quiz, questions: [] })) };
    TestBed.configureTestingModule({ imports: [QuizEditorComponent], providers: [{ provide: QuizApiService, useValue: api }, ConfirmationService, MessageService] });
    TestBed.overrideComponent(QuizEditorComponent, { set: { template: '', imports: [] } });
    const seen = vi.fn();
    TestBed.inject(CourseChanges).saved$.subscribe(seen);
    const fixture = TestBed.createComponent(QuizEditorComponent);
    const cmp = fixture.componentInstance;
    fixture.componentRef.setInput('lessonId', 'l1');
    fixture.detectChanges();
    await tick(20);
    expect(seen).not.toHaveBeenCalled();
    cmp.edited(cmp.questions()[0]);
    await tick(1000);
    expect(seen).toHaveBeenCalledTimes(1);
    vi.spyOn(TestBed.inject(ConfirmationService), 'confirm').mockImplementation((c) => { c.accept?.(); return TestBed.inject(ConfirmationService); });
    cmp.edited(cmp.questions()[0]);
    fixture.destroy(); // leaves before the pause is over: the question is still sent
    await tick(20);
    expect(seen).toHaveBeenCalledTimes(2);
    await cmp.deleteQuestion(cmp.questions()[0]);
    expect(seen).toHaveBeenCalledTimes(3);
  });
});
