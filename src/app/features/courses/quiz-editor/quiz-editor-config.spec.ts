// OP160 step 2: Quiz configuration number fields save once the admin finishes typing, never per key,
// and a wrong value gets a plain message instead of being saved or showing a server error.
import { TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { QuizApiService } from '../../../core/api/quiz.api.service';
import { QuizEditorComponent } from './quiz-editor.component';

const quiz = {
  id: 'z1', course_id: 'c1', lesson_id: 'l1', title: 'Quiz', instructions: null,
  pass_mark_percent: 70, randomise_question_order: false, randomise_option_order: false,
  max_attempts: null, cooldown_hours: null, time_limit_minutes: null,
  show_correct_answers: 'always', show_explanations: true, questions_per_screen: 'one', allow_retake_after_pass: false,
  question_count: 0, total_points: 0, other_quizzes_in_course: 0, questions: [],
};

async function render(over: Record<string, unknown> = {}) {
  const api = {
    getForLesson: vi.fn().mockResolvedValue({ ...quiz, ...over }),
    applyToCourse: vi.fn().mockResolvedValue({ updated: 2 }),
    updateConfig: vi.fn().mockImplementation(async (_id: string, patch: Record<string, unknown>) => ({ ...quiz, ...patch })),
  };
  TestBed.configureTestingModule({ imports: [QuizEditorComponent], providers: [{ provide: QuizApiService, useValue: api }, ConfirmationService, MessageService] });
  const fixture = TestBed.createComponent(QuizEditorComponent);
  fixture.componentRef.setInput('lessonId', 'l1');
  fixture.detectChanges(); // runs ngOnChanges: loads the quiz
  for (let i = 0; i < 20 && fixture.componentInstance.loading(); i++) await new Promise((r) => setTimeout(r, 10));
  fixture.componentInstance.configOpen.set(true);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const typeKeys = async (id: string, text: string) => {
    const box = input(id);
    box.value = '';
    for (const ch of text) {
      box.value += ch;
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const finish = async (id: string) => {
    input(id).dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { api, el, input, typeKeys, finish, fixture };
}

describe('Quiz configuration number fields (OP160 step 2)', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('C-01 typing 60 saves nothing per key, then saves 60 once when the admin finishes', async () => {
    const { api, typeKeys, finish, input } = await render();
    await typeKeys('qe-pass-mark', '60');
    expect(api.updateConfig).not.toHaveBeenCalled();
    expect(input('qe-pass-mark').value).toBe('60');
    await finish('qe-pass-mark');
    expect(api.updateConfig).toHaveBeenCalledTimes(1);
    expect(api.updateConfig).toHaveBeenCalledWith('z1', { pass_mark_percent: 60 }, { ownMessage: true });
  });

  it('C-02 an empty or out-of-range pass mark is not saved, shows a plain message and puts the saved value back', async () => {
    const { api, typeKeys, finish, input, el } = await render();
    await typeKeys('qe-pass-mark', '');
    await finish('qe-pass-mark');
    expect(api.updateConfig).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a whole number from 1 to 100.');
    expect(input('qe-pass-mark').value).toBe('70');
    await typeKeys('qe-pass-mark', '150');
    await finish('qe-pass-mark');
    expect(api.updateConfig).not.toHaveBeenCalled();
    expect(input('qe-pass-mark').value).toBe('70');
  });

  it('C-03 attempts, cooldown and time limit take whole numbers from 0; a part number is refused', async () => {
    const { api, typeKeys, finish, el, input } = await render();
    input('qe-max-attempts').value = '1.5'; // set in one go: the test DOM clears a half-typed "1."
    await finish('qe-max-attempts');
    expect(api.updateConfig).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a whole number, 0 or more.');
    await typeKeys('qe-time-limit', '20');
    await finish('qe-time-limit');
    expect(api.updateConfig).toHaveBeenCalledWith('z1', { time_limit_minutes: 20 }, { ownMessage: true });
    expect(el.textContent).not.toContain('Enter a whole number, 0 or more.');
  });

  it('C-04 "Allow retakes after passing" is a switch with help text, off by default, and saves when turned on', async () => {
    const { api, el } = await render();
    const row = [...el.querySelectorAll('.cfg-toggle')].find((r) => r.textContent?.includes('Allow retakes after passing'))!;
    expect(row.textContent).toContain('once passed, the quiz is complete');
    const box = row.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    expect(box.checked).toBe(false);
    box.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(api.updateConfig).toHaveBeenCalledWith('z1', { allow_retake_after_pass: true }, { ownMessage: true });
  });

  it('C-05 OP160 step 11 "Apply these settings to all quizzes in this course": greyed out for the only quiz, otherwise asks first', async () => {
    const only = await render();
    const row = only.el.querySelector('[data-testid=apply-to-course]')!;
    expect(row.textContent).toContain('This is the only quiz in this course.');
    expect(row.querySelector('app-help-tip')).not.toBeNull();
    expect(row.querySelector<HTMLButtonElement>('[data-testid=apply-to-course-btn]')!.disabled).toBe(true);
    TestBed.resetTestingModule();

    const two = await render({ other_quizzes_in_course: 2 });
    const row2 = two.el.querySelector('[data-testid=apply-to-course]')!;
    expect(row2.textContent).toContain('2 other quizzes in this course will get these settings.');
    const confirm = TestBed.inject(ConfirmationService);
    let asked: { accept?: () => unknown; message?: string } | undefined;
    vi.spyOn(confirm, 'confirm').mockImplementation((c) => { asked = c as typeof asked; return confirm; });
    row2.querySelector<HTMLButtonElement>('[data-testid=apply-to-course-btn]')!.click();
    expect(asked?.message).toContain('2 other quizzes');
    expect(two.api.applyToCourse).not.toHaveBeenCalled(); // nothing until Yes
    await asked!.accept!();
    expect(two.api.applyToCourse).toHaveBeenCalledWith('z1', { ownMessage: true });
  });
});
