// src/app/features/certificates/cert-preview-modal.component.ts
import { Component, HostListener, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { CertificatesApiService, CertIssuanceRow } from '../../core/api/certificates.api.service';

/** M6 mockup 09 — certificate preview modal (image + download / verify). */
@Component({
  selector: 'app-cert-preview-modal',
  templateUrl: './cert-preview-modal.component.html',
  styleUrl: './cert-preview-modal.component.scss',
})
export class CertPreviewModalComponent {
  private api = inject(CertificatesApiService);
  private toast = inject(MessageService);

  @Input({ required: true }) row!: CertIssuanceRow;
  @Input() isAdmin = false;
  @Output() closed = new EventEmitter<void>();
  @Output() revoke = new EventEmitter<void>();

  readonly downloading = signal(false);
  /** LF24: 'pending' when the picture is not ready yet (the API answers 202 "generating", not an image). */
  readonly imgState = signal<'loading' | 'ok' | 'pending'>('loading');
  private readonly attempt = signal(0);
  previewUrl(): string {
    const url = this.api.previewImageUrl(this.row.certificate_id_text);
    return this.attempt() ? `${url}?try=${this.attempt()}` : url;
  }
  onImgError(): void { this.imgState.set('pending'); }
  retryPreview(): void { this.attempt.update((n) => n + 1); this.imgState.set('loading'); }

  absDate(iso: string | null): string { if (!iso) return '—'; const d = new Date(iso); return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  statusClass(): string {
    if (this.row.status === 'revoked') return 'status-revoked';
    if (this.row.status === 'expired') return 'status-expired';
    if (this.row.expires_soon) return 'status-expiring';
    return 'status-active';
  }

  async download(): Promise<void> {
    this.downloading.set(true);
    try { await this.api.downloadCert(this.row.certificate_id_text); }
    catch { this.toast.add({ severity: 'error', summary: 'Download unavailable', detail: 'The PDF may still be generating or was revoked.', life: 4000 }); }
    finally { this.downloading.set(false); }
  }
  verify(): void { window.open(this.row.verification_url, '_blank'); }
  close(): void { this.closed.emit(); }

  statusLabel(): string {
    if (this.row.status === 'revoked') return 'Revoked';
    if (this.row.status === 'expired') return 'Expired';
    if (this.row.expires_soon) return 'Expiring soon';
    return 'Active';
  }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    this.close();
  }
}
