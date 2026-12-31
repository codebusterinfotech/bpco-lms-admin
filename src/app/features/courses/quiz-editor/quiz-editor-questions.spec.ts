// OP160 step 3 (user 1a + b): a complete question saves by itself; saving one question never drops
// another unsaved or unfinished question; an unfinished one stays on the page as a draft.
import { TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { QuizApiService } from '../../../core/api/quiz.api.service';
import { QuizEditorComponent } from './quiz-editor.component';

interface Q { id: string; question_type: string; question_text: string; explanation: string | null; points: number; partial_credit_enabled: boolean; sort_order: number; options: { id: string; option_text: string; is_correct: boolean; sort_order: number }[] }

const SAVE_WAIT = 1100; // the editor waits 800 ms after the last change

async function render() {
  const server: { questions: Q[] } = { questions: [] };
  let n = 0;
  const quizOf = () => ({
    id: 'z1', course_id: 'c1', lesson_id: 'l1', title: 'Quiz', instructions: null, pass_mark_percent: 70,
    randomise_question_order: false, randomise_option_order: false, max_attempts: null, cooldown_hours: null,
    time_limit_minutes: null, show_correct_answers: 'always', show_explanations: true, questions_per_screen: 'one',
    question_count: server.questions.length, total_points: server.questions.length,
    questions: server.questions.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o })) })),
  });
  const toQ = (id: string, p: { question_type: string; question_text: string; explanation: string | null; points: number; partial_credit_enabled: boolean; options: { option_text: string; is_correct: boolean }[] }, order: number): Q => ({
    id, question_type: p.question_type, question_text: p.question_text, explanation: p.explanation, points: p.points,
    partial_credit_enabled: p.partial_credit_enabled, sort_order: order,
    options: p.options.map((o, i) => ({ id: `${id}-o${i}`, option_text: o.option_text, is_correct: o.is_correct, sort_order: i })),
  });
  const api = {
    getForLesson: vi.fn().mockImplementation(async () => quizOf()),
    updateConfig: vi.fn(),
    addQuestion: vi.fn().mockImplementation(async (_z: string, p: Parameters<typeof toQ>[1]) => {
      server.questions.push(toQ(`s${++n}`, p, server.questions.length));
      return quizOf();
    }),
    updateQuestion: vi.fn().mockImplementation(async (_z: string, id: string, p: Parameters<typeof toQ>[1]) => {
      const i = server.questions.findIndex((q) => q.id === id);
      server.questions[i] = toQ(id, p, i);
      return quizOf();
    }),
    deleteQuestion: vi.fn(),
    reorderQuestions: vi.fn(),
  };
  TestBed.configureTestingModule({ imports: [QuizEditorComponent], providers: [{ provide: QuizApiService, useValue: api }, ConfirmationService, MessageService] });
  const fixture = TestBed.createComponent(QuizEditorComponent);
  fixture.componentRef.setInput('lessonId', 'l1');
  fixture.detectChanges();
  for (let i = 0; i < 20 && fixture.componentInstance.loading(); i++) await new Promise((r) => setTimeout(r, 10));
  const cmp = fixture.componentInstance;
  cmp.questionsOpen.set(true);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const settle = async (ms = 0) => {
    await new Promise((r) => setTimeout(r, ms));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const type = async (selector: string, value: string, index = 0) => {
    const box = el.querySelectorAll<HTMLInputElement>(selector)[index];
    box.value = value;
    box.dispatchEvent(new Event('input'));
    await settle();
  };
  /** Add a single-choice question; fill its text and, when given, its two options. */
  const add = async (text: string, options?: [string, string]) => {
    cmp.addQuestion('single_choice');
    await settle();
    await type('.q-text-input', text);
    if (options) {
      await type('.opt-text', options[0], 0);
      await type('.opt-text', options[1], 1);
    }
  };
  const rows = () => [...el.querySelectorAll('.q-collapsed .q-text')].map((n) => n.textContent?.trim());
  return { api, cmp, el, settle, add, type, rows };
}

describe('Quiz questions save by themselves (OP160 step 3)', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('E-01 a complete question saves on its own, with no Save click', async () => {
    const { api, add, settle } = await render();
    await add('Capital of India?', ['Delhi', 'Mumbai']);
    await settle(SAVE_WAIT);
    expect(api.addQuestion).toHaveBeenCalledTimes(1);
    expect(api.addQuestion.mock.calls[0][1]).toMatchObject({ question_text: 'Capital of India?' });
  });

  it('E-02 saving one question keeps an unfinished question on the page, with what it still needs', async () => {
    const { api, cmp, add, settle, rows, el } = await render();
    await add('Unfinished one'); // no options yet: cannot be saved
    await add('Finished one', ['Yes', 'No']);
    await settle(SAVE_WAIT);
    expect(api.addQuestion).toHaveBeenCalledTimes(1);
    expect(rows()).toEqual(['Unfinished one', 'Finished one']);
    expect(cmp.questions().map((q) => q.question_text)).toEqual(['Unfinished one', 'Finished one']);
    expect(el.textContent).toContain('Draft: add at least two options');
    // The summary counts what is saved, and the draft apart.
    expect(el.querySelector('.quiz-summary')?.textContent?.replace(/\s+/g, ' ')).toContain('1 question');
    expect(el.querySelector('.quiz-summary')?.textContent?.replace(/\s+/g, ' ')).toContain('1 draft not saved');
  });

  it('E-03 an unsaved edit on a saved question survives another question being saved', async () => {
    const { api, cmp, add, settle, type } = await render();
    await add('First', ['A', 'B']);
    await settle(SAVE_WAIT);
    await add('Second', ['C', 'D']);
    // While Second waits to save, change First's text: the reply for Second must not undo it.
    cmp.toggleExpand(cmp.questions()[0].id);
    await settle();
    await type('.q-text-input', 'First, edited');
    await settle(SAVE_WAIT);
    expect(cmp.questions().map((q) => q.question_text)).toEqual(['First, edited', 'Second']);
    expect(api.updateQuestion).toHaveBeenCalledWith('z1', expect.any(String), expect.objectContaining({ question_text: 'First, edited' }), { ownMessage: true });
  });

  it('E-04 the editor tells the builder while a question is unfinished', async () => {
    const { cmp, add, settle } = await render();
    const seen: boolean[] = [];
    const out = (cmp as unknown as { unfinishedChange?: { subscribe(fn: (v: boolean) => void): void } }).unfinishedChange;
    expect(out).toBeTruthy();
    out!.subscribe((v) => seen.push(v));
    await add('Half done');
    await settle();
    expect(seen.at(-1)).toBe(true);
  });

  const boxes = (el: HTMLElement) => [...el.querySelectorAll<HTMLInputElement>('.opt-text')].map((b) => b.value);
  const addOption = (el: HTMLElement) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Add option')!.click();

  it('E-05 SW68: a new empty option on a saved question stays after the save, and is saved once it has text', async () => {
    const { api, add, el, settle, type } = await render();
    await add('Capital of India?', ['Delhi', 'Mumbai']);
    await settle(SAVE_WAIT);
    addOption(el);
    await settle(SAVE_WAIT);
    expect(boxes(el)).toEqual(['Delhi', 'Mumbai', '']);
    await type('.opt-text', 'Surat', 2);
    await settle(SAVE_WAIT);
    expect(boxes(el)).toEqual(['Delhi', 'Mumbai', 'Surat']);
    expect(api.updateQuestion.mock.calls.at(-1)![2].options.map((o: { option_text: string }) => o.option_text)).toEqual(['Delhi', 'Mumbai', 'Surat']);
  });

  it('E-06 SW68: an option emptied to be written again stays in its place, and is saved in that place', async () => {
    const { api, add, el, settle, type } = await render();
    await add('Pick', ['One', 'Two']);
    addOption(el);
    await settle();
    await type('.opt-text', 'Three', 2);
    await settle(SAVE_WAIT);
    await type('.opt-text', '', 1);
    await settle(SAVE_WAIT);
    expect(boxes(el)).toEqual(['One', '', 'Three']);
    await type('.opt-text', 'Two again', 1);
    await settle(SAVE_WAIT);
    expect(api.updateQuestion.mock.calls.at(-1)![2].options.map((o: { option_text: string }) => o.option_text)).toEqual(['One', 'Two again', 'Three']);
  });

  it('E-07 SW68: an empty option stays when another question is saved', async () => {
    const { cmp, add, el, settle } = await render();
    await add('First', ['A', 'B']);
    await settle(SAVE_WAIT);
    addOption(el);
    await settle(SAVE_WAIT);
    await add('Second', ['C', 'D']);
    await settle(SAVE_WAIT);
    expect(cmp.questions().map((q) => q.options.map((o) => o.option_text))).toEqual([['A', 'B', ''], ['C', 'D']]);
  });
});
