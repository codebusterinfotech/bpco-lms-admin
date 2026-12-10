// src/app/features/courses/unlock/unlock-field.component.ts
import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HelpTipComponent } from '../../../shared/components/help-tip/help-tip.component';
import { dayInZone } from '../../../shared/format/time-zones';

/** What the field saves: days after enrolment, or a fixed calendar day ('YYYY-MM-DD'), or clear (null). */
export type UnlockPatch = { unlock_offset_days: number | null } | { unlock_date: string | null };

const MAX_DAYS = 3650;

/**
 * Unlock day of one module or lesson in a scheduled course (LF4, DEC-105).
 * Shows "days after enrolment" or "fixed date" to match the course's date basis; saves on leaving the field.
 */
@Component({
  selector: 'app-unlock-field',
  imports: [FormsModule, HelpTipComponent],
  template: `
    <div class="uf" data-testid="unlock-field">
      <div class="uf__label">Unlocks <app-help-tip label="Unlocks" [text]="helpText()" /></div>
      @if (dateMode() === 'absolute') {
        <div class="uf__row">
          <span class="uf__word">Opens on</span>
          <input class="uf__input uf__input--date" type="date" data-testid="unlock-date" [disabled]="readOnly()"
                 [ngModel]="dateValue()" (ngModelChange)="dateValue.set($event)" (blur)="saveDate()" (change)="saveDate()" />
        </div>
        <!-- OP174 (DEC-218 Q6): the day opens at 12:00 AM in the workspace time zone. -->
        <div class="uf__hint" data-testid="unlock-zone">Opens at 12:00 AM, {{ timeZone() }} time (workspace time zone)</div>
        @if (isPast()) { <div class="uf__hint">This date has passed, so it is open now.</div> }
      } @else {
        <div class="uf__row">
          <input class="uf__input" type="number" min="0" [max]="max" step="1" data-testid="unlock-days" placeholder="Now" [disabled]="readOnly()"
                 [class.uf__input--bad]="!!daysError()"
                 [ngModel]="daysValue()" (ngModelChange)="daysValue.set($event)" (blur)="saveDays()" />
          <span class="uf__word">days after enrolment</span>
        </div>
        @if (daysError(); as e) { <div class="uf__err">{{ e }}</div> }
      }
      <div class="uf__hint">Leave empty to open it straight away (still in order if the course is sequential).</div>
    </div>
  `,
  styles: [`
    .uf { display: flex; flex-direction: column; gap: 0.35rem; }
    .uf__label { font-size: 0.75rem; font-weight: 600; color: #475569; display: inline-flex; align-items: center; }
    .uf__row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .uf__word { font-size: 0.8125rem; color: #334155; }
    .uf__input { width: 84px; height: 32px; border: 1px solid #CBD5E1; border-radius: 6px; padding: 0 0.5rem; font-size: 0.8125rem; }
    .uf__input--date { width: 160px; }
    .uf__input--bad { border-color: #DC2626; }
    .uf__err { font-size: 0.75rem; color: #DC2626; }
    .uf__hint { font-size: 0.75rem; color: #64748B; line-height: 1.4; }
  `],
})
export class UnlockFieldComponent {
  /** The course's date basis: 'relative_enrolment' or 'absolute'. */
  readonly dateMode = input.required<string | null>();
  readonly offsetDays = input<number | null>(null);
  /** OP174: the saved fixed day, 'YYYY-MM-DD'. */
  readonly unlockDate = input<string | null>(null);
  /** OP174: the workspace time zone the day opens in (from the builder tree). */
  readonly timeZone = input<string>('Asia/Kolkata');
  /** 'module' or 'lesson', for the help text. */
  readonly kind = input<'module' | 'lesson'>('module');
  /** OP219: an archived course; the field shows its value but cannot be changed. */
  readonly readOnly = input(false);
  readonly save = output<UnlockPatch>();

  readonly max = MAX_DAYS;
  readonly daysValue = signal<number | string | null>(null);
  readonly dateValue = signal<string>('');
  readonly daysError = signal<string | null>(null);

  readonly helpText = computed(() =>
    this.dateMode() === 'absolute'
      ? `Everyone can open this ${this.kind()} from the start of this day.`
      // OP173: wording agreed with the user 2026-12-06.
      : 'Counted in calendar days from the day each learner was enrolled. For example, 7 means it opens at 12:00 AM on the 7th day after that day, in the workspace time zone (set in Settings › General). 0 or empty means it opens straight away.',
  );
  readonly isPast = computed(() => {
    // OP174: the day has started in the workspace time zone.
    const d = this.dateValue();
    return !!d && d <= dayInZone(new Date(), this.timeZone());
  });

  constructor() {
    // Follow the saved values (new selection, or a save that failed and was put back).
    effect(() => {
      this.daysValue.set(this.offsetDays());
      this.daysError.set(null);
    });
    effect(() => {
      this.dateValue.set(this.unlockDate() ?? '');
    });
  }

  saveDays(): void {
    const raw = this.daysValue();
    const empty = raw === null || raw === '' || raw === undefined;
    const n = empty ? null : Number(raw);
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > MAX_DAYS)) {
      this.daysError.set(`Use a whole number from 0 to ${MAX_DAYS}.`);
      return;
    }
    this.daysError.set(null);
    if (n === this.offsetDays()) return;
    this.save.emit({ unlock_offset_days: n });
  }

  saveDate(): void {
    // OP174: the calendar day itself; the server opens it at 12:00 AM in the workspace zone.
    const day = this.dateValue() || null;
    if (day === (this.unlockDate() ?? null)) return;
    this.save.emit({ unlock_date: day });
  }
}
