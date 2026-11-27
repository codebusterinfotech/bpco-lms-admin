// src/app/features/courses/quiz-editor/quiz-editor.component.ts
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { Component, Input, OnChanges, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { QuizApiService } from '../../../core/api/quiz.api.service';
import { QuestionType, QuizContent, QuizQuestion } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';

/** Local editable copy of a question (id is 'tmp_*' until first saved). */
interface DraftQuestion {
  id: string;
  question_type: QuestionType;
  question_text: string;
  explanation: string;
  points: number;
  partial_credit_enabled: boolean;
  options: { option_text: string; is_correct: boolean }[];
  dirty: boolean;
}

let tmpSeq = 0;

type NumberField = 'pass_mark_percent' | 'max_attempts' | 'cooldown_hours' | 'time_limit_minutes';

@Component({
  selector: 'app-quiz-editor',
  imports: [KeyActivateDirective, SelectAutoFilterDirective, FormsModule, Select, HelpTipComponent],
  templateUrl: './quiz-editor.component.html',
  styleUrl: './quiz-editor.component.scss',
})
export class QuizEditorComponent implements OnChanges {
  // LF10, LF11, LF13, LF14 (user 2026-11-05): what these settings do, in plain words.
  readonly partialHelp = 'For questions with more than one right answer: each right tick earns its share of the points and each wrong tick takes a share away (never below 0). Off: all right and nothing wrong, or 0.';
  readonly perScreenHelp = 'One: one question at a time with Previous and Next. All: every question on one page with one Submit.';
  readonly showCorrectHelp = "When learners see the right answers in their 'Review answers' after submitting: always, only after they pass, or never. When hidden, they still see their own answers and which questions they got right or wrong, but not the right option. To make guessing over many tries harder, limit the attempts.";

  @Input({ required: true }) lessonId!: string;

  private api = inject(QuizApiService);

  readonly typeOptions = [
    { label: 'Single choice', value: 'single_choice' },
    { label: 'Multiple choice', value: 'multiple_choice' },
    { label: 'True / false', value: 'true_false' },
  ];
  readonly perScreenOptions = [
    { label: 'One at a time', value: 'one' },
    { label: 'All on one page', value: 'all' },
  ];
  readonly showAnswersOptions = [
    { label: 'Always', value: 'always' },
    { label: 'Only after passing', value: 'only_after_pass' },
    { label: 'Never', value: 'never' },
  ];

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly savedAt = signal<number | null>(null);
  /** Count of in-flight autosave requests — drives the Google-Docs-style status. */
  private readonly inflight = signal(0);
  readonly autosaveStatus = computed<'idle' | 'saving' | 'saved'>(() =>
    this.inflight() > 0 ? 'saving' : this.savedAt() ? 'saved' : 'idle',
  );
  readonly quiz = signal<QuizContent | null>(null);
  readonly questions = signal<DraftQuestion[]>([]);
  /** Questions and Quiz configuration cards start collapsed; toggled by clicking their headers. */
  readonly questionsOpen = signal(false);
  readonly configOpen = signal(false);
  readonly expandedId = signal<string | null>(null);
  readonly savingId = signal<string | null>(null);
  readonly dragId = signal<string | null>(null);

  readonly totalPoints = computed(() =>
    this.questions().reduce((s, q) => s + (Number(q.points) || 0), 0),
  );

  async ngOnChanges(): Promise<void> {
    this.error.set(null);
    this.expandedId.set(null);
    this.loading.set(true);
    try {
      const q = await this.api.getForLesson(this.lessonId);
      this.applyQuiz(q);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load the quiz.');
    } finally {
      this.loading.set(false);
    }
  }

  private applyQuiz(q: QuizContent): void {
    this.quiz.set(q);
    this.questions.set(q.questions.map((x) => this.toDraft(x)));
  }
  private toDraft(q: QuizQuestion): DraftQuestion {
    return {
      id: q.id,
      question_type: q.question_type,
      question_text: q.question_text,
      explanation: q.explanation ?? '',
      points: q.points,
      partial_credit_enabled: q.partial_credit_enabled,
      options: q.options.map((o) => ({ option_text: o.option_text, is_correct: o.is_correct })),
      dirty: false,
    };
  }

  // ---- expand / labels ----
  toggleExpand(id: string): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }
  typeLabel(t: QuestionType): string {
    return t === 'single_choice' ? 'SINGLE' : t === 'multiple_choice' ? 'MULTIPLE' : 'TRUE / FALSE';
  }
  isMulti(q: DraftQuestion): boolean {
    return q.question_type === 'multiple_choice';
  }

  // ---- add / edit questions ----
  addQuestion(type: QuestionType): void {
    const id = `tmp_${++tmpSeq}`;
    const base: DraftQuestion = {
      id,
      question_type: type,
      question_text: '',
      explanation: '',
      points: 1,
      partial_credit_enabled: false,
      options:
        type === 'true_false'
          ? [
              { option_text: 'True', is_correct: true },
              { option_text: 'False', is_correct: false },
            ]
          : [
              { option_text: '', is_correct: true },
              { option_text: '', is_correct: false },
            ],
      dirty: true,
    };
    this.questions.update((qs) => [...qs, base]);
    this.expandedId.set(id);
  }

  onTypeChange(q: DraftQuestion, type: QuestionType): void {
    q.question_type = type;
    if (type === 'true_false') {
      q.options = [
        { option_text: 'True', is_correct: true },
        { option_text: 'False', is_correct: false },
      ];
    } else if (q.options.length < 2) {
      q.options = [
        { option_text: '', is_correct: true },
        { option_text: '', is_correct: false },
      ];
    } else if (type === 'single_choice') {
      // collapse to a single correct
      let seen = false;
      q.options.forEach((o) => {
        if (o.is_correct && !seen) seen = true;
        else o.is_correct = false;
      });
      if (!seen) q.options[0].is_correct = true;
    }
    q.dirty = true;
    this.touch();
  }

  markCorrect(q: DraftQuestion, idx: number): void {
    if (this.isMulti(q)) {
      q.options[idx].is_correct = !q.options[idx].is_correct;
    } else {
      q.options.forEach((o, i) => (o.is_correct = i === idx));
    }
    q.dirty = true;
    this.touch();
  }
  addOption(q: DraftQuestion): void {
    if (q.question_type === 'true_false') return;
    q.options.push({ option_text: '', is_correct: false });
    q.dirty = true;
    this.touch();
  }
  removeOption(q: DraftQuestion, idx: number): void {
    if (q.question_type === 'true_false' || q.options.length <= 2) return;
    const wasCorrect = q.options[idx].is_correct;
    q.options.splice(idx, 1);
    if (wasCorrect && !this.isMulti(q) && !q.options.some((o) => o.is_correct))
      q.options[0].is_correct = true;
    q.dirty = true;
    this.touch();
  }
  touch(): void {
    this.questions.update((qs) => [...qs]); // nudge change detection on nested mutation
  }

  correctHint(q: DraftQuestion): string {
    if (q.question_type === 'multiple_choice') return 'pick all that are correct';
    if (q.question_type === 'true_false') return 'pick the correct answer';
    return 'pick exactly one correct';
  }

  /** Mirror the backend rules so we surface a clear message instead of a 400 toast. */
  private validationError(q: DraftQuestion): string | null {
    if (!q.question_text.trim()) return 'Add the question text before saving.';
    if (q.question_type !== 'true_false') {
      const filled = q.options.filter((o) => o.option_text.trim());
      if (filled.length < 2) return 'Add at least two options.';
    }
    if (!q.options.some((o) => o.is_correct)) return 'Mark at least one correct answer.';
    return null;
  }

  async saveQuestion(q: DraftQuestion): Promise<void> {
    const quiz = this.quiz();
    if (!quiz) return;
    const invalid = this.validationError(q);
    if (invalid) {
      this.error.set(invalid);
      this.expandedId.set(q.id);
      return;
    }
    this.savingId.set(q.id);
    this.error.set(null);
    const payload = {
      question_type: q.question_type,
      question_text: q.question_text,
      explanation: q.explanation.trim() || null,
      points: Number(q.points) || 1,
      partial_credit_enabled: q.partial_credit_enabled,
      options: q.options.map((o) => ({ option_text: o.option_text, is_correct: o.is_correct })),
    };
    try {
      const updated = await this.autosave(() =>
        q.id.startsWith('tmp_')
          ? this.api.addQuestion(quiz.id, payload)
          : this.api.updateQuestion(quiz.id, q.id, payload),
      );
      this.applyQuiz(updated);
      // keep the most-recently-added question expanded
      if (q.id.startsWith('tmp_')) {
        const last = updated.questions[updated.questions.length - 1];
        this.expandedId.set(last?.id ?? null);
      }
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the question.');
    } finally {
      this.savingId.set(null);
    }
  }

  async deleteQuestion(q: DraftQuestion): Promise<void> {
    const quiz = this.quiz();
    if (q.id.startsWith('tmp_')) {
      this.questions.update((qs) => qs.filter((x) => x.id !== q.id));
      if (this.expandedId() === q.id) this.expandedId.set(null);
      return;
    }
    if (!quiz) return;
    try {
      const updated = await this.autosave(() => this.api.deleteQuestion(quiz.id, q.id));
      this.applyQuiz(updated);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not delete the question.');
    }
  }

  // ---- drag reorder (saved questions only) ----
  onDragStart(q: DraftQuestion): void {
    this.dragId.set(q.id);
  }
  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
  }
  async onDrop(target: DraftQuestion): Promise<void> {
    const fromId = this.dragId();
    this.dragId.set(null);
    if (!fromId || fromId === target.id) return;
    const arr = [...this.questions()];
    const fromIdx = arr.findIndex((x) => x.id === fromId);
    const toIdx = arr.findIndex((x) => x.id === target.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    this.questions.set(arr);
    const quiz = this.quiz();
    const savedIds = arr.filter((x) => !x.id.startsWith('tmp_')).map((x) => x.id);
    if (quiz && savedIds.length) {
      try {
        const updated = await this.autosave(() => this.api.reorderQuestions(quiz.id, savedIds));
        this.applyQuiz(updated);
      } catch (err) {
        this.error.set(apiError(err).message ?? 'Could not reorder the questions.');
      }
    }
  }

  // ---- config autosave ----
  /** OP160: the number field that holds a wrong value, with a plain message under it. */
  readonly cfgError = signal<{ field: NumberField; message: string } | null>(null);
  private cfgSeq = 0;

  /**
   * OP160 step 2: a number field saves once the admin finishes (leaves the field, presses Enter or
   * uses the arrows), never per key: typing "60" used to save 6, then 60, and a late reply could
   * leave 6. A wrong value is not saved; the field goes back to the saved value with a message.
   */
  saveNumber(field: NumberField, input: HTMLInputElement): void {
    const quiz = this.quiz();
    if (!quiz) return;
    const isPass = field === 'pass_mark_percent';
    const raw = input.value.trim();
    const n = Number(raw);
    const current = Number(quiz[field] ?? 0);
    // Empty means 0 ("no limit") on the attempt, cooldown and time fields; the pass mark needs a value.
    const ok = raw === '' ? !isPass : Number.isInteger(n) && (isPass ? n >= 1 && n <= 100 : n >= 0);
    if (!ok) {
      this.cfgError.set({ field, message: isPass ? 'Enter a whole number from 1 to 100.' : 'Enter a whole number, 0 or more.' });
      input.value = String(current);
      return;
    }
    this.cfgError.set(null);
    const value = raw === '' ? 0 : n;
    input.value = String(value);
    if (value !== current) void this.patchConfig({ [field]: value });
  }

  async patchConfig(patch: Record<string, unknown>): Promise<void> {
    const quiz = this.quiz();
    if (!quiz) return;
    this.quiz.set({ ...quiz, ...(patch as Partial<QuizContent>) });
    const seq = ++this.cfgSeq;
    try {
      const updated = await this.autosave(() => this.api.updateConfig(quiz.id, patch));
      // Only the newest reply is shown, so an older one arriving late cannot undo a newer change.
      if (seq === this.cfgSeq) this.quiz.set({ ...updated });
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save quiz settings.');
    }
  }

  /**
   * Runs an autosave request with a Google-Docs-style status: the header shows
   * "Saving…" (with a spinner) while any request is in flight, flipping to
   * "Saved" only once the API resolves. Errors propagate to the caller.
   */
  private async autosave<T>(op: () => Promise<T>): Promise<T> {
    this.inflight.update((n) => n + 1);
    try {
      const result = await op();
      this.savedAt.set(Date.now());
      return result;
    } finally {
      this.inflight.update((n) => n - 1);
    }
  }
}
