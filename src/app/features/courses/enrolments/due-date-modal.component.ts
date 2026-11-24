// src/app/features/courses/enrolments/due-date-modal.component.ts
import { Component, HostListener, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EnrolmentsApiService, EnrolmentListItem } from '../../../core/api/enrolments.api.service';
import { apiError } from '../../../core/api/api-error';

type DueMode = 'clear' | 'absolute' | 'extend';

/** Change-due-date modal — single (04a) and bulk (04b) variants. */
@Component({
  selector: 'app-due-date-modal',
  imports: [FormsModule, DatePipe],
  templateUrl: './due-date-modal.component.html',
  styleUrl: './due-date-modal.component.scss',
})
export class DueDateModalComponent implements OnInit {
  /** Single-row target, or null for bulk. */
  @Input() enrolment: EnrolmentListItem | null = null;
  /** Bulk: the selected rows (used for breakdown + which are active). */
  @Input() rows: EnrolmentListItem[] = [];

  @Output() updated = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  private api = inject(EnrolmentsApiService);

  readonly mode = signal<DueMode>('extend');
  extendDays = 14;
  absoluteDate = '';
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly isBulk = computed(() => !this.enrolment);
  readonly activeRows = computed(() => this.rows.filter((r) => r.status === 'active'));
  readonly inactiveCount = computed(() => this.rows.length - this.activeRows().length);

  // Plain methods (not computed signals): they read `extendDays`/`absoluteDate`,
  // which are plain ngModel properties. A computed() wouldn't re-run on a
  // non-signal change, so validity would never update as the admin types/picks.
  extendValid(): boolean { return this.extendDays >= 1 && this.extendDays <= 365; }
  absoluteValid(): boolean { return !!this.absoluteDate && new Date(this.absoluteDate).getTime() > Date.now(); }
  valid(): boolean {
    switch (this.mode()) {
      case 'clear': return true;
      case 'extend': return this.extendValid();
      case 'absolute': return this.absoluteValid();
      default: return false;
    }
  }

  ngOnInit(): void {
    // Default to a sensible mode: extend for single with a due date, else specific date.
    if (!this.isBulk() && !this.enrolment?.due_date) this.mode.set('absolute');
  }

  private fmt(d: Date): string {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /** New absolute due date for the single "extend" preview. */
  private extendedDate(): Date {
    const base = this.enrolment?.due_date ? new Date(this.enrolment.due_date) : new Date();
    return new Date(base.getTime() + this.extendDays * 86_400_000);
  }

  previewText(): string {
    if (this.mode() === 'clear') return 'The due date will be cleared. Learners can complete anytime.';
    if (!this.valid()) return 'Enter a valid due date to continue.';
    if (this.isBulk()) {
      if (this.mode() === 'absolute') return `All ${this.activeRows().length} active learners will be due on ${this.fmt(new Date(this.absoluteDate))}.`;
      return `Each active learner's due date will be set to ${this.extendDays} days from today.`;
    }
    if (this.mode() === 'absolute') return `Due date will be set to ${this.fmt(new Date(this.absoluteDate))}.`;
    const from = this.enrolment?.due_date ? this.fmt(new Date(this.enrolment.due_date)) : 'today';
    return `Due date will move from ${from} to ${this.fmt(this.extendedDate())} (extended by ${this.extendDays} days).`;
  }

  dueLabel(): { text: string; cls: string } {
    const iso = this.enrolment?.due_date;
    if (!iso) return { text: 'No due date', cls: '' };
    const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
    if (days < 0) return { text: `OVERDUE BY ${Math.abs(days)} DAYS`, cls: 'due-badge--overdue' };
    return { text: `DUE IN ${days} DAYS`, cls: 'due-badge--soon' };
  }

  submitLabel(): string {
    if (this.isBulk()) return `Update ${this.activeRows().length} due date${this.activeRows().length === 1 ? '' : 's'}`;
    return 'Update due date';
  }

  async submit(): Promise<void> {
    if (!this.valid() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.isBulk()) {
        const ids = this.activeRows().map((r) => r.id);
        if (this.mode() === 'clear') await this.api.bulkDueDate(ids, 'none');
        else if (this.mode() === 'absolute') await this.api.bulkDueDate(ids, 'absolute', new Date(this.absoluteDate).toISOString());
        else await this.api.bulkDueDate(ids, 'relative', this.extendDays);
      } else {
        const id = this.enrolment!.id;
        if (this.mode() === 'clear') await this.api.updateDueDate(id, 'none');
        else if (this.mode() === 'absolute') await this.api.updateDueDate(id, 'absolute', new Date(this.absoluteDate).toISOString());
        else await this.api.updateDueDate(id, 'absolute', this.extendedDate().toISOString());
      }
      this.updated.emit();
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not update due date.');
    } finally {
      this.saving.set(false);
    }
  }

  close(): void { this.closed.emit(); }

  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.close();
  }
}
