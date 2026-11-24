// src/app/features/courses/enrolments/cancel-modal.component.ts
import { Component, HostListener, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EnrolmentsApiService, EnrolmentListItem } from '../../../core/api/enrolments.api.service';
import { apiError } from '../../../core/api/api-error';

/** Cancel-enrolment modal — single (05a) and bulk (05b, type-to-confirm >10). */
@Component({
  selector: 'app-cancel-modal',
  imports: [FormsModule],
  templateUrl: './cancel-modal.component.html',
  styleUrl: './cancel-modal.component.scss',
})
export class CancelModalComponent {
  @Input() enrolment: EnrolmentListItem | null = null;
  @Input() rows: EnrolmentListItem[] = [];

  @Output() cancelled = new EventEmitter<number>();
  @Output() closed = new EventEmitter<void>();

  private api = inject(EnrolmentsApiService);

  reason = '';
  confirmText = '';
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly isBulk = computed(() => !this.enrolment);
  readonly activeRows = computed(() => this.rows.filter((r) => r.status === 'active'));
  readonly activeCount = computed(() => this.isBulk() ? this.activeRows().length : 1);
  readonly inactiveCount = computed(() => this.rows.length - this.activeRows().length);
  /** Type-to-confirm required for large bulk cancels. */
  readonly needsConfirm = computed(() => this.isBulk() && this.activeCount() > 10);
  readonly confirmPhrase = computed(() => `CANCEL ${this.activeCount()}`);
  /**
   * Plain method (not a computed signal) on purpose: it reads `confirmText`,
   * which is a plain ngModel-bound property. A computed() would not re-run on
   * a non-signal change, so the button would never enable while typing.
   */
  confirmOk(): boolean {
    return !this.needsConfirm() || this.confirmText.trim() === this.confirmPhrase();
  }

  submitLabel(): string {
    if (this.isBulk()) return `Cancel ${this.activeCount()} enrolment${this.activeCount() === 1 ? '' : 's'}`;
    return 'Cancel enrolment';
  }

  /** Up to 5 avatars for the selection pile (bulk header). */
  pileRows(): EnrolmentListItem[] { return this.rows.slice(0, 5); }
  pileMore(): number { return Math.max(0, this.rows.length - 5); }
  avatarClass(i: number): string {
    const n = (i % 5) + 1;
    return n === 1 ? 'pile__avatar' : `pile__avatar pile__avatar--p${n}`;
  }

  async submit(): Promise<void> {
    if (!this.confirmOk() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      if (this.isBulk()) {
        let ok = 0;
        for (const r of this.activeRows()) {
          try { await this.api.cancel(r.id, this.reason || undefined); ok += 1; } catch { /* continue */ }
        }
        this.cancelled.emit(ok);
      } else {
        await this.api.cancel(this.enrolment!.id, this.reason || undefined);
        this.cancelled.emit(1);
      }
    } catch (err) {
      this.error.set(apiError(err).message ?? 'Could not cancel.');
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
