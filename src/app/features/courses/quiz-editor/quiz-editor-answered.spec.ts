// OP153 / OP160 step 4 (user 6a): questions learners already answered keep their answer choices,
// cannot be deleted, and their picked options cannot be removed; other deletes ask first.
import { TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { QuizApiService } from '../../../core/api/quiz.api.service';
import { QuizEditorComponent } from './quiz-editor.component';

const question = (id: string, answered: boolean) => ({
  id, question_type: 'single_choice', question_text: `Question ${id}`, explanation: null, points: 1,
  partial_credit_enabled: false, sort_order: 0, answered,
  options: [
    { id: `${id}-a`, option_text: 'Yes', is_correct: true, sort_order: 0, picked: answered },
    { id: `${id}-b`, option_text: 'No', is_correct: false, sort_order: 1, picked: false },
    { id: `${id}-c`, option_text: 'Maybe', is_correct: false, sort_order: 2, picked: false },
  ],
});
const quiz = {
  id: 'z1', course_id: 'c1', lesson_id: 'l1', title: 'Quiz', instructions: null, pass_mark_percent: 70,
  randomise_question_order: false, randomise_option_order: false, max_attempts: null, cooldown_hours: null,
  time_limit_minutes: null, show_correct_answers: 'always', show_explanations: true, questions_per_screen: 'one',
  question_count: 2, total_points: 2, questions: [question('q1', true), question('q2', false)],
};

async function render() {
  const api = {
    getForLesson: vi.fn().mockResolvedValue(quiz),
    updateConfig: vi.fn(),
    addQuestion: vi.fn(),
    updateQuestion: vi.fn().mockResolvedValue(quiz),
    deleteQuestion: vi.fn().mockResolvedValue({ ...quiz, questions: [quiz.questions[0]] }),
    reorderQuestions: vi.fn(),
  };
  TestBed.configureTestingModule({ imports: [QuizEditorComponent], providers: [{ provide: QuizApiService, useValue: api }, ConfirmationService, MessageService] });
  const fixture = TestBed.createComponent(QuizEditorComponent);
  fixture.componentRef.setInput('lessonId', 'l1');
  fixture.detectChanges();
  for (let i = 0; i < 20 && fixture.componentInstance.loading(); i++) await new Promise((r) => setTimeout(r, 10));
  const cmp = fixture.componentInstance;
  cmp.questionsOpen.set(true);
  const settle = async (ms = 0) => {
    await new Promise((r) => setTimeout(r, ms));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  return { api, cmp, settle, el: fixture.nativeElement as HTMLElement };
}

describe('Answered quiz questions (OP153, OP160 step 4)', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('A-01 saving an edited question sends each option with its id', async () => {
    const { api, cmp, settle } = await render();
    const q = cmp.questions()[0];
    q.question_text = 'Reworded';
    cmp.edited(q);
    await settle(1100);
    expect(api.updateQuestion).toHaveBeenCalledTimes(1);
    expect(api.updateQuestion.mock.calls[0][2].options.map((o: { id?: string }) => o.id)).toEqual(['q1-a', 'q1-b', 'q1-c']);
  });

  it('A-02 an answered question is not deleted: no request, a plain note on the question', async () => {
    const { api, cmp, settle, el } = await render();
    const ask = vi.spyOn(TestBed.inject(ConfirmationService), 'confirm');
    cmp.toggleExpand('q1');
    await cmp.deleteQuestion(cmp.questions()[0]);
    await settle();
    expect(api.deleteQuestion).not.toHaveBeenCalled();
    expect(ask).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Learners have already answered this question, so it cannot be deleted.');
  });

  it('A-03 deleting an unanswered saved question asks first in the app box (OP251); Cancel keeps it, Delete deletes it', async () => {
    const { api, cmp } = await render();
    const answers = [false, true];
    const ask = vi.spyOn(TestBed.inject(ConfirmationService), 'confirm').mockImplementation((c) => {
      if (answers.shift()) c.accept?.(); else c.reject?.();
      return TestBed.inject(ConfirmationService);
    });
    await cmp.deleteQuestion(cmp.questions()[1]);
    expect(api.deleteQuestion).not.toHaveBeenCalled();
    expect(ask.mock.calls[0][0]).toMatchObject({ key: 'quiz-delete-question', header: 'Delete this question?', message: 'This cannot be undone.', acceptLabel: 'Delete', rejectLabel: 'Cancel' });
    await cmp.deleteQuestion(cmp.questions()[1]);
    expect(api.deleteQuestion).toHaveBeenCalledWith('z1', 'q2', { ownMessage: true });
  });

  it('A-04 an option learners picked stays; the note says why', async () => {
    const { cmp, settle, el } = await render();
    cmp.toggleExpand('q1');
    cmp.removeOption(cmp.questions()[0], 0);
    await settle();
    expect(cmp.questions()[0].options.map((o) => o.option_text)).toEqual(['Yes', 'No', 'Maybe']);
    expect(el.textContent).toContain('Learners picked this option, so it cannot be removed.');
  });
});
