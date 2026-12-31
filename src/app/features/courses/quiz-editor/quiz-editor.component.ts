// src/app/features/courses/quiz-editor/quiz-editor.component.ts
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { SelectAutoFilterDirective } from '../../../shared/select-auto-filter.directive';
import { QuizApiService } from '../../../core/api/quiz.api.service';
import { QuestionType, QuizContent, QuizQuestion } from '../../../core/api/course.types';
import { apiError } from '../../../core/api/api-error';
import { CourseChanges } from '../course-changes';
import { KeyActivateDirective } from '../../../shared/a11y/key-activate.directive';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { QuizSettingsFieldsComponent } from '../../../shared/components/quiz-settings-fields/quiz-settings-fields.component';

/** Local editable copy of a question (id is 'tmp_*' until first saved). */
interface DraftQuestion {
  id: string;
  question_type: QuestionType;
  question_text: string;
  explanation: string;
  points: number;
  partial_credit_enabled: boolean;
  /** id and picked come from the server (OP153): ids are sent back so saving keeps the options. */
  options: { id?: string; option_text: string; is_correct: boolean; picked?: boolean }[];
  /** OP153: learners have this question in a submitted attempt, so it cannot be deleted. */
  answered?: boolean;
  /** Changed on this page and not saved yet. */
  dirty: boolean;
  /** Goes up on every edit, so a save reply can tell whether the admin typed more meanwhile. */
  version: number;
}

/** OP160 step 3: a complete question saves this long after its last change. */
export const QUESTION_SAVE_DELAY_MS = 800;

let tmpSeq = 0;


/** OP153 (user 6a): same words as the API's refusals. */
const ANSWERED_NOTE = 'Learners have already answered this question, so it cannot be deleted. You can still edit its text and options.';
const PICKED_NOTE = 'Learners picked this option, so it cannot be removed. Change its text or mark it as wrong instead.';

@Component({
  selector: 'app-quiz-editor',
  imports: [KeyActivateDirective, SelectAutoFilterDirective, FormsModule, Select, HelpTipComponent, QuizSettingsFieldsComponent, ConfirmDialog],
  templateUrl: './quiz-editor.component.html',
  styleUrl: './quiz-editor.component.scss',
})
export class QuizEditorComponent implements OnChanges, OnDestroy {
  // LF10, LF11, LF13, LF14 (user 2026-11-05): what these settings do, in plain words.
  readonly partialHelp = 'For questions with more than one right answer: each right tick earns its share of the points and each wrong tick takes a share away (never below 0). Off: all right and nothing wrong, or 0.';

  @Input({ required: true }) lessonId!: string;
  /** OP219: the course is archived; questions and settings show, nothing can be changed. */
  @Input() readOnly = false;
  /** OP160 step 3: true while a question save is waiting or running (the builder shows "Saving…"). */
  @Output() busyChange = new EventEmitter<boolean>();
  /** OP160 step 3: true while a question on the page is unfinished, so leaving would lose it. */
  @Output() unfinishedChange = new EventEmitter<boolean>();

  private api = inject(QuizApiService);
  private readonly changes = inject(CourseChanges); // SW69: the builder's "N to go"

  readonly typeOptions = [
    { label: 'Single choice', value: 'single_choice' },
    { label: 'Multiple choice', value: 'multiple_choice' },
    { label: 'True / false', value: 'true_false' },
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
  /** OP153: a short note shown on one question (why it cannot be deleted, or an option removed). */
  readonly note = signal<{ id: string; message: string } | null>(null);
  readonly savingId = signal<string | null>(null);
  readonly dragId = signal<string | null>(null);

  /** OP160 step 3: the summary counts saved questions (what learners get); new drafts are shown apart. */
  readonly savedQuestions = computed(() => this.questions().filter((q) => !q.id.startsWith('tmp_')));
  readonly draftCount = computed(() => this.questions().length - this.savedQuestions().length);
  readonly totalPoints = computed(() =>
    this.savedQuestions().reduce((s, q) => s + (Number(q.points) || 0), 0),
  );

  /** Pending question saves by question id (waiting for the pause after typing). */
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly waiting = signal(0);
  /** Question saves run one at a time, so a new question's server id is never mixed up. */
  private queue: Promise<void> = Promise.resolve();
  readonly unfinished = computed(() => this.questions().some((q) => q.dirty && !!this.missing(q)));

  constructor() {
    effect(() => this.unfinishedChange.emit(this.unfinished()));
    effect(() => this.busyChange.emit(this.waiting() > 0 || this.inflight() > 0));
  }

  ngOnDestroy(): void {
    // Leaving the lesson: send any complete question that was still waiting for the pause.
    for (const [id, t] of this.timers) {
      clearTimeout(t);
      void this.enqueueSave(id);
    }
    this.timers.clear();
    // The admin chose to leave: nothing unfinished is held here any more.
    this.unfinishedChange.emit(false);
    this.busyChange.emit(false);
  }

  async ngOnChanges(): Promise<void> {
    this.error.set(null);
    this.expandedId.set(null);
    this.loading.set(true);
    try {
      const q = await this.api.getForLesson(this.lessonId, { ownMessage: true });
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
      options: q.options.map((o) => ({ id: o.id, option_text: o.option_text, is_correct: o.is_correct, picked: !!o.picked })),
      answered: !!q.answered,
      dirty: false,
      version: 0,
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
      version: 0,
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
    this.edited(q);
  }

  markCorrect(q: DraftQuestion, idx: number): void {
    if (this.readOnly) return; // OP219
    if (this.isMulti(q)) {
      q.options[idx].is_correct = !q.options[idx].is_correct;
    } else {
      q.options.forEach((o, i) => (o.is_correct = i === idx));
    }
    this.edited(q);
  }
  addOption(q: DraftQuestion): void {
    if (q.question_type === 'true_false') return;
    q.options.push({ option_text: '', is_correct: false });
    this.edited(q);
  }
  removeOption(q: DraftQuestion, idx: number): void {
    if (q.question_type === 'true_false' || q.options.length <= 2) return;
    if (q.options[idx].picked) {
      this.note.set({ id: q.id, message: PICKED_NOTE });
      return;
    }
    const wasCorrect = q.options[idx].is_correct;
    q.options.splice(idx, 1);
    if (wasCorrect && !this.isMulti(q) && !q.options.some((o) => o.is_correct))
      q.options[0].is_correct = true;
    this.edited(q);
  }
  touch(): void {
    this.questions.update((qs) => [...qs]); // nudge change detection on nested mutation
  }

  /** OP160 step 3: every change marks the question and saves it once the admin pauses (if complete). */
  edited(q: DraftQuestion): void {
    q.dirty = true;
    q.version += 1;
    this.touch();
    this.schedule(q.id);
  }

  private schedule(id: string): void {
    const old = this.timers.get(id);
    if (old) clearTimeout(old);
    else this.waiting.update((n) => n + 1);
    this.timers.set(id, setTimeout(() => {
      this.timers.delete(id);
      this.waiting.update((n) => n - 1);
      void this.enqueueSave(id);
    }, QUESTION_SAVE_DELAY_MS));
  }

  correctHint(q: DraftQuestion): string {
    if (q.question_type === 'multiple_choice') return 'pick all that are correct';
    if (q.question_type === 'true_false') return 'pick the correct answer';
    return 'pick exactly one correct';
  }

  /**
   * What a question still needs before it can be saved (same rules as the API), or null when it is
   * complete. Shown on the question as "Draft: …".
   */
  missing(q: DraftQuestion): string | null {
    if (!q.question_text.trim()) return 'add the question text';
    if (q.question_type !== 'true_false' && q.options.filter((o) => o.option_text.trim()).length < 2)
      return 'add at least two options';
    if (!q.options.some((o) => o.is_correct && (q.question_type === 'true_false' || o.option_text.trim())))
      return 'mark the right answer';
    const pts = Number(q.points);
    if (!Number.isInteger(pts) || pts < 1 || pts > 100) return 'set points as a whole number from 1 to 100';
    return null;
  }

  /** Saves run one after another; each looks up the question as it is at that moment. */
  private enqueueSave(id: string): Promise<void> {
    this.queue = this.queue.then(() => this.saveQuestion(id)).catch(() => undefined);
    return this.queue;
  }

  private async saveQuestion(id: string): Promise<void> {
    const quiz = this.quiz();
    const q = this.questions().find((x) => x.id === id);
    if (!quiz || !q || !q.dirty || this.missing(q)) return;
    this.savingId.set(q.id);
    this.error.set(null);
    const version = q.version;
    const payload = {
      question_type: q.question_type,
      question_text: q.question_text,
      explanation: q.explanation.trim() || null,
      points: Number(q.points),
      partial_credit_enabled: q.partial_credit_enabled,
      // Half-filled spare options are left out, as the API would drop them anyway.
      options: q.options
        .filter((o) => q.question_type === 'true_false' || o.option_text.trim())
        .map((o) => ({ ...(o.id ? { id: o.id } : {}), option_text: o.option_text, is_correct: o.is_correct })),
    };
    const isNew = q.id.startsWith('tmp_');
    const knownIds = new Set(this.questions().filter((x) => !x.id.startsWith('tmp_')).map((x) => x.id));
    try {
      const updated = await this.autosave(() =>
        isNew ? this.api.addQuestion(quiz.id, payload, { ownMessage: true }) : this.api.updateQuestion(quiz.id, q.id, payload, { ownMessage: true }),
      );
      const serverId = isNew ? updated.questions.find((s) => !knownIds.has(s.id))?.id : q.id;
      this.syncFromServer(updated, serverId ? { localId: q.id, serverId, version } : undefined);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not save the question.');
    } finally {
      this.savingId.set(null);
    }
  }

  /**
   * OP160 step 3: take the server's copy without losing work on this page. Questions not saved yet
   * (new or edited) stay as they are; a question edited again while its save was running keeps the
   * newer text and saves again. The order on the page stays as the admin sees it.
   */
  private syncFromServer(updated: QuizContent, saved?: { localId: string; serverId: string; version: number }): void {
    this.quiz.set(updated);
    const server = new Map(updated.questions.map((s) => [s.id, s]));
    const next: DraftQuestion[] = [];
    for (const local of this.questions()) {
      if (saved && local.id === saved.localId) {
        const s = server.get(saved.serverId);
        if (local.version !== saved.version) {
          next.push({ ...local, id: saved.serverId }); // typed more during the save: keep it, save again
        } else if (s) {
          next.push(this.fromServer(local, s));
        }
        continue;
      }
      if (local.id.startsWith('tmp_') || local.dirty) {
        next.push(local);
        continue;
      }
      const s = server.get(local.id);
      if (s) next.push(this.fromServer(local, s));
    }
    this.questions.set(next);
    if (!saved) return;
    if (saved.localId !== saved.serverId) {
      // A new question got its real id: a save still waiting under the temporary id moves to it.
      const t = this.timers.get(saved.localId);
      if (t) {
        clearTimeout(t);
        this.timers.delete(saved.localId);
        this.waiting.update((n) => n - 1);
      }
      if (this.expandedId() === saved.localId) this.expandedId.set(saved.serverId);
    }
    const again = next.find((x) => x.id === saved.serverId);
    if (again?.dirty && !this.timers.has(again.id)) this.schedule(again.id);
  }

  /**
   * SW68: the server's copy of a question, with the options that are still empty on this page kept in
   * their place. The server never holds an empty option, so without this a new one went away about a
   * second after "Add option", while the admin was still thinking.
   */
  private fromServer(local: DraftQuestion, s: QuizQuestion): DraftQuestion {
    const draft: DraftQuestion = { ...this.toDraft(s), version: local.version };
    if (draft.question_type === 'true_false' || local.options.every((o) => o.option_text.trim())) return draft;
    const saved = [...draft.options];
    // An emptied option is gone on the server, so it goes on without its old id.
    const options = local.options.flatMap((o) => (o.option_text.trim() ? saved.splice(0, 1) : [{ option_text: o.option_text, is_correct: o.is_correct }]));
    return { ...draft, options: [...options, ...saved] };
  }

  /** OP251 (wording agreed 2026-12-10): true = Delete. */
  private askDelete(): Promise<boolean> {
    return new Promise<boolean>((resolve) =>
      this.confirm.confirm({
        key: 'quiz-delete-question',
        header: 'Delete this question?',
        message: 'This cannot be undone.',
        acceptLabel: 'Delete',
        rejectLabel: 'Cancel',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-text',
        accept: () => resolve(true),
        reject: () => resolve(false),
      }),
    );
  }

  async deleteQuestion(q: DraftQuestion): Promise<void> {
    // OP153 (user 6a): an answered question stays (learners' attempts keep their answers to it).
    if (q.answered) {
      this.note.set({ id: q.id, message: ANSWERED_NOTE });
      return;
    }
    // A saved question is gone for good once deleted, so ask first (OP251: the app's own box).
    if (!q.id.startsWith('tmp_') && !(await this.askDelete())) return;
    const quiz = this.quiz();
    const timer = this.timers.get(q.id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(q.id);
      this.waiting.update((n) => n - 1);
    }
    if (q.id.startsWith('tmp_')) {
      this.questions.update((qs) => qs.filter((x) => x.id !== q.id));
      if (this.expandedId() === q.id) this.expandedId.set(null);
      return;
    }
    if (!quiz) return;
    try {
      const updated = await this.autosave(() => this.api.deleteQuestion(quiz.id, q.id, { ownMessage: true }));
      this.questions.update((qs) => qs.filter((x) => x.id !== q.id));
      this.syncFromServer(updated);
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not delete the question.');
    }
  }

  // ---- drag reorder (saved questions only) ----
  onDragStart(q: DraftQuestion): void {
    if (this.readOnly) return; // OP219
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
        const updated = await this.autosave(() => this.api.reorderQuestions(quiz.id, savedIds, { ownMessage: true }));
        this.syncFromServer(updated); // OP160: keeps unsaved questions and edits
      } catch (err) {
        this.error.set(apiError(err).message ?? 'Could not reorder the questions.');
      }
    }
  }

  // ---- config autosave ----
  private cfgSeq = 0;

  // ---- OP160 step 11 (user 2a): "Apply these settings to all quizzes in this course" ----
  private confirm = inject(ConfirmationService);
  private toast = inject(MessageService);
  readonly applying = signal(false);
  readonly applyHelp =
    "Copies this quiz's settings above (pass mark, attempts, cooldown, time limit, questions per screen, correct answers, the four switches) to every other quiz in this course. Their questions, titles and instructions are not changed. To set what new quizzes start with, use Settings › General › Quiz defaults.";

  applyNote(q: QuizContent): string {
    const n = q.other_quizzes_in_course;
    return n ? `${n} other quiz${n === 1 ? '' : 'zes'} in this course will get these settings.` : 'This is the only quiz in this course.';
  }

  applyToCourse(q: QuizContent): void {
    const n = q.other_quizzes_in_course;
    if (!n || this.applying()) return;
    this.confirm.confirm({
      key: 'quiz-apply-to-course',
      header: 'Apply to all quizzes in this course?',
      message: `The ${n === 1 ? 'other quiz' : `${n} other quizzes`} in this course will get this quiz's settings. Their questions, titles and instructions stay as they are.`,
      acceptLabel: 'Apply to all',
      rejectLabel: 'Cancel',
      accept: async () => {
        this.applying.set(true);
        try {
          const res = await this.autosave(() => this.api.applyToCourse(q.id, { ownMessage: true }));
          this.toast.add({ severity: 'success', summary: 'Settings applied', detail: `${res.updated} quiz${res.updated === 1 ? '' : 'zes'} in this course now use these settings.`, life: 4000 });
        } catch (err) {
          this.error.set(apiError(err).message ?? 'Could not apply the settings.');
        } finally {
          this.applying.set(false);
        }
      },
    });
  }

  async patchConfig(patch: Record<string, unknown>): Promise<void> {
    const quiz = this.quiz();
    if (!quiz) return;
    this.quiz.set({ ...quiz, ...(patch as Partial<QuizContent>) });
    const seq = ++this.cfgSeq;
    try {
      const updated = await this.autosave(() => this.api.updateConfig(quiz.id, patch, { ownMessage: true }));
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
      this.changes.emit();
      return result;
    } finally {
      this.inflight.update((n) => n - 1);
    }
  }
}
