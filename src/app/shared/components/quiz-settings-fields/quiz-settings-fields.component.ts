// src/app/shared/components/quiz-settings-fields/quiz-settings-fields.component.ts
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { QuizSettings } from '../../../core/api/course.types';
import { HelpTipComponent } from '../help-tip/help-tip.component';
import { SelectAutoFilterDirective } from '../../select-auto-filter.directive';

type NumberField = 'pass_mark_percent' | 'max_attempts' | 'cooldown_hours' | 'time_limit_minutes';

/**
 * OP160 step 11: the ten quiz settings as one set of fields, used by a quiz's Quiz configuration and
 * by Settings › General › Quiz defaults, so both look and check the same. It saves nothing itself:
 * each finished change goes out through `changed` and the page saves it.
 */
@Component({
  selector: 'app-quiz-settings-fields',
  imports: [FormsModule, Select, SelectAutoFilterDirective, HelpTipComponent],
  templateUrl: './quiz-settings-fields.component.html',
  styleUrl: './quiz-settings-fields.component.scss',
})
export class QuizSettingsFieldsComponent {
  @Input({ required: true }) value!: QuizSettings;
  /** Start of each field's id, so two sets on one page never clash ("qe" in the quiz editor). */
  @Input() idPrefix = 'qe';
  @Input() disabled = false;
  @Output() changed = new EventEmitter<Partial<QuizSettings>>();

  // LF10, LF11, LF13, LF14 (user 2026-11-05): what these settings do, in plain words.
  readonly perScreenHelp = 'One: one question at a time with Previous and Next. All: every question on one page with one Submit.';
  readonly showCorrectHelp = "When learners see the right answers in their 'Review answers' after submitting: always, only after they pass, or never. When hidden, they still see their own answers and which questions they got right or wrong, but not the right option. Explanations follow this setting too. To make guessing over many tries harder, limit the attempts.";
  readonly perScreenOptions = [
    { label: 'One at a time', value: 'one' },
    { label: 'All on one page', value: 'all' },
  ];
  readonly showAnswersOptions = [
    { label: 'Always', value: 'always' },
    { label: 'Only after passing', value: 'only_after_pass' },
    { label: 'Never', value: 'never' },
  ];

  /** OP160: the number field that holds a wrong value, with a plain message under it. */
  readonly cfgError = signal<{ field: NumberField; message: string } | null>(null);

  id(name: string): string {
    return `${this.idPrefix}-${name}`;
  }

  /**
   * OP160 step 2: a number field saves once the admin finishes (leaves the field, presses Enter or
   * uses the arrows), never per key: typing "60" used to save 6, then 60, and a late reply could
   * leave 6. A wrong value is not saved; the field goes back to the saved value with a message.
   */
  saveNumber(field: NumberField, input: HTMLInputElement): void {
    const isPass = field === 'pass_mark_percent';
    const raw = input.value.trim();
    const n = Number(raw);
    const current = Number(this.value[field] ?? 0);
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
    if (value !== current) this.changed.emit({ [field]: value });
  }

  set(patch: Partial<QuizSettings>): void {
    this.changed.emit(patch);
  }
}
