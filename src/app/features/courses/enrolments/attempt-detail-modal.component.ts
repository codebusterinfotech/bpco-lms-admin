// src/app/features/courses/enrolments/attempt-detail-modal.component.ts
import { Component, HostListener, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { QuizAnalyticsApiService, AttemptDetail, AttemptAnswer, AttemptAnswerOption } from '../../../core/api/quiz-analytics.api.service';
import { apiError } from '../../../core/api/api-error';

/** Single attempt detail (mockup 09) — shown as a modal drill-down from 03/08. */
@Component({
  selector: 'app-attempt-detail-modal',
  imports: [],
  templateUrl: './attempt-detail-modal.component.html',
  styleUrl: './attempt-detail-modal.component.scss',
})
export class AttemptDetailModalComponent implements OnInit {
  @Input({ required: true }) attemptId!: string;
  @Output() closed = new EventEmitter<void>();

  private api = inject(QuizAnalyticsApiService);
  readonly loading = signal(true);
  readonly data = signal<AttemptDetail | null>(null);
  readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.data.set(await this.api.attemptDetail(this.attemptId));
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not load attempt.');
    } finally {
      this.loading.set(false);
    }
  }

  close(): void { this.closed.emit(); }

  initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  // ---- score helpers --------------------------------------------------------

  scoreColor(): string {
    const a = this.data()?.attempt;
    if (!a || a.score_percent == null) return '#0F172A';
    if (a.passed) return '#047857';
    if (a.score_percent >= a.pass_mark_percent - 10) return '#B45309';
    return '#B91C1C';
  }
  fillColor(): string {
    const a = this.data()?.attempt;
    if (!a) return '#DC2626';
    if (a.passed) return '#10B981';
    if (a.status === 'timed_out') return '#F59E0B';
    return '#DC2626';
  }
  fmtTime(s: number | null): string {
    if (s == null) return '—';
    const m = Math.floor(s / 60), sec = s % 60;
    return m ? `${m}m ${sec.toString().padStart(2, '0')}s` : `${sec}s`;
  }
  fmtDateTime(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  // ---- question card helpers ------------------------------------------------

  qcardClass(a: AttemptAnswer): string {
    if (a.is_correct) return 'qcard--correct';
    if (a.points_earned > 0) return 'qcard--partial';
    return 'qcard--incorrect';
  }
  ptsClass(a: AttemptAnswer): string {
    if (a.is_correct) return 'qcard__pts__earned';
    if (a.points_earned > 0) return 'qcard__pts__earned qcard__pts__earned--partial';
    return 'qcard__pts__earned qcard__pts__earned--zero';
  }
  typeClass(t: string): string {
    if (t === 'multiple_choice') return 'qcard__type--mc';
    if (t === 'true_false') return 'qcard__type--tf';
    return 'qcard__type--sc';
  }
  typeLabel(t: string): string {
    if (t === 'multiple_choice') return 'Multiple choice';
    if (t === 'true_false') return 'True / false';
    return 'Single choice';
  }
  isMulti(t: string): boolean { return t === 'multiple_choice'; }

  /** Row style class for an option: correct / selected-wrong / selected-right / plain. */
  optClass(o: AttemptAnswerOption): string {
    if (o.selected && o.is_correct) return 'opt--selected-right';
    if (o.selected && !o.is_correct) return 'opt--selected-wrong';
    if (o.is_correct) return 'opt--correct';
    return '';
  }
  optFlag(o: AttemptAnswerOption): { text: string; cls: string; check: boolean; cross: boolean } | null {
    if (o.selected && o.is_correct) return { text: "Learner's choice, correct", cls: 'opt__flag--selected-right', check: true, cross: false };
    if (o.selected && !o.is_correct) return { text: 'Wrong, selected', cls: 'opt__flag--selected-wrong', check: false, cross: true };
    if (o.is_correct) return { text: 'Correct, missed', cls: 'opt__flag--correct', check: false, cross: false };
    return null;
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.close();
  }
}
