// src/app/features/courses/enrolments/re-enrol-modal.component.ts
import { certificatesShown } from '../../../core/tenant/certificates';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { Component, HostListener, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EnrolmentsApiService, DueDateMode } from '../../../core/api/enrolments.api.service';
import { apiError } from '../../../core/api/api-error';

/** Re-enrol modal (07). Opened for cancelled, expired and completed enrolments (OP189). */
@Component({
  selector: 'app-re-enrol-modal',
  imports: [PluralPipe, FormsModule],
  templateUrl: './re-enrol-modal.component.html',
  styleUrl: './re-enrol-modal.component.scss',
})
export class ReEnrolModalComponent implements OnInit {
  /** SW56: false = nothing here names certificates. */
  protected readonly certificates = certificatesShown();
  @Input({ required: true }) enrolmentId!: string;
  @Input() courseTitle = '';
  @Input() prevLessonsCompleted = 0;
  @Input() prevTotalLessons = 0;
  @Input() prevQuizBest: number | null = null;
  @Input() prevQuizAttempts = 0;
  @Input() prevTimeSpentSeconds = 0;
  @Input() cancelledAgo = '';
  @Input() courseDefaultDueDays: number | null = null;
  /** OP189: the enrolment being re-enrolled is completed: no "Previous progress" choice, it starts fresh. */
  @Input() prevCompleted = false;

  @Output() reEnrolled = new EventEmitter<string>(); // new enrolment id
  @Output() closed = new EventEmitter<void>();

  private api = inject(EnrolmentsApiService);

  preserve = signal(true);
  dueMode = signal<DueDateMode>('relative');
  relativeDays = 14;
  absoluteDate = '';
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  // Plain methods: read ngModel-bound plain props, so they must re-run each CD
  // cycle rather than only on signal changes.
  relativeValid(): boolean { return this.relativeDays >= 1 && this.relativeDays <= 365; }
  absoluteValid(): boolean { return !!this.absoluteDate && new Date(this.absoluteDate).getTime() > Date.now(); }
  dueValid(): boolean {
    switch (this.dueMode()) {
      case 'relative': return this.relativeValid();
      case 'absolute': return this.absoluteValid();
      default: return true;
    }
  }

  ngOnInit(): void {
    if (this.courseDefaultDueDays != null) this.relativeDays = this.courseDefaultDueDays;
    // OP189 (user 2026-12-05): a completed enrolment is re-enrolled fresh (the API refuses keeping progress).
    if (this.prevCompleted) this.preserve.set(false);
  }

  timeSpent(): string {
    const s = this.prevTimeSpentSeconds;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  async submit(): Promise<void> {
    if (!this.dueValid() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const value = this.dueMode() === 'relative' ? this.relativeDays : this.dueMode() === 'absolute' ? new Date(this.absoluteDate).toISOString() : undefined;
    try {
      const res = await this.api.reEnrol(this.enrolmentId, {
        due_date_mode: this.dueMode(),
        due_date_value: value,
        preserve_prior_progress: this.preserve(),
      });
      this.reEnrolled.emit(res.new_enrolment?.id ?? '');
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not re-enrol.');
    } finally {
      this.saving.set(false);
    }
  }

  close(): void { this.closed.emit(); }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.close();
  }
}
