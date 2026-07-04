// src/app/features/certificates/cert-action-modal.component.ts
import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { CertificatesApiService, CertIssuanceRow } from '../../core/api/certificates.api.service';

export type CertActionKind = 'reissue' | 'revoke';

/** M6 mockups 07 (re-issue) + 08 (revoke) — reason-capture confirm modal. */
@Component({
  selector: 'app-cert-action-modal',
  imports: [FormsModule],
  templateUrl: './cert-action-modal.component.html',
  styleUrl: './cert-action-modal.component.scss',
})
export class CertActionModalComponent {
  private api = inject(CertificatesApiService);
  private toast = inject(MessageService);

  @Input({ required: true }) kind!: CertActionKind;
  @Input({ required: true }) row!: CertIssuanceRow;
  @Output() done = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  reason = '';
  notifyLearner = false;
  readonly submitting = signal(false);

  get isRevoke(): boolean { return this.kind === 'revoke'; }
  get maxLen(): number { return this.isRevoke ? 2000 : 500; }
  valid(): boolean { const r = this.reason.trim(); return r.length >= 1 && r.length <= this.maxLen; }

  async submit(): Promise<void> {
    if (!this.valid() || this.submitting()) return;
    this.submitting.set(true);
    try {
      if (this.isRevoke) {
        await this.api.revoke(this.row.certificate_id_text, { reason: this.reason.trim() });
        this.toast.add({ severity: 'success', summary: 'Certificate revoked', detail: this.row.certificate_id_text, life: 4000 });
      } else {
        await this.api.reissue(this.row.certificate_id_text, { reason: this.reason.trim(), notify_learner: this.notifyLearner });
        this.toast.add({ severity: 'success', summary: 'Certificate re-issued', detail: 'Snapshots refreshed and the PDF regenerated.', life: 4000 });
      }
      this.done.emit();
    } catch (e) {
      this.toast.add({ severity: 'error', summary: this.isRevoke ? 'Revoke failed' : 'Re-issue failed', detail: (e as { error?: { error?: { message?: string } } })?.error?.error?.message ?? 'Something went wrong.', life: 4000 });
    } finally { this.submitting.set(false); }
  }

  close(): void { if (!this.submitting()) this.closed.emit(); }
}
