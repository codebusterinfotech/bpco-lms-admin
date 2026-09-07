// src/app/features/certificates/signatory-modal.component.ts
import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { CertificatesApiService, Signatory } from '../../core/api/certificates.api.service';
import { UPLOAD_LIMITS, tooLargeMessage, withinLimit } from '../../core/upload/upload-limits';

/** M6 mockup 02 — add / edit signatory modal (name, designation, default, signature PNG). */
@Component({
  selector: 'app-signatory-modal',
  imports: [FormsModule],
  templateUrl: './signatory-modal.component.html',
  styleUrl: './signatory-modal.component.scss',
})
export class SignatoryModalComponent {
  private api = inject(CertificatesApiService);
  private toast = inject(MessageService);

  @Input() set signatory(s: Signatory | null) {
    this.editing = s;
    this.fullName = s?.full_name ?? '';
    this.designation = s?.designation ?? '';
    this.isDefault = s?.is_default ?? false;
    this.existingSignatureUrl.set(s?.signature_url ?? null);
    this.file = null; this.filePreview.set(null);
  }
  /** Name of the current default signatory (shown in the demotion hint). */
  @Input() currentDefaultName: string | null = null;
  @Output() saved = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  editing: Signatory | null = null;
  fullName = ''; designation = ''; isDefault = false;
  file: File | null = null;
  readonly filePreview = signal<string | null>(null);
  readonly existingSignatureUrl = signal<string | null>(null);
  readonly saving = signal(false);
  readonly dragOver = signal(false);
  readonly uploadError = signal<string | null>(null);

  valid(): boolean {
    return this.fullName.trim().length > 0 && this.fullName.trim().length <= 120 &&
      this.designation.trim().length > 0 && this.designation.trim().length <= 120;
  }

  onFileInput(ev: Event): void { this.acceptFile((ev.target as HTMLInputElement).files?.[0]); }
  onDrop(ev: DragEvent): void { ev.preventDefault(); this.dragOver.set(false); this.acceptFile(ev.dataTransfer?.files?.[0]); }
  onDragOver(ev: DragEvent): void { ev.preventDefault(); this.dragOver.set(true); }
  onDragLeave(): void { this.dragOver.set(false); }

  /** Client-side validation: PNG, size-capped, ≤800×400 px (matches backend + mockup 02). */
  private acceptFile(f: File | undefined): void {
    this.uploadError.set(null);
    if (!f) return;
    if (f.type !== 'image/png') { this.fail('The signature must be a PNG file.'); return; }
    if (!withinLimit(f, UPLOAD_LIMITS.signature)) {
      this.fail(tooLargeMessage(f, UPLOAD_LIMITS.signature, 'The signature image'));
      return;
    }
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width > 800 || img.height > 400) { this.fail('The signature must be at most 800 by 400 pixels.'); return; }
      this.file = f;
      const reader = new FileReader();
      reader.onload = () => this.filePreview.set(reader.result as string);
      reader.readAsDataURL(f);
    };
    img.onerror = () => { URL.revokeObjectURL(url); this.fail('Could not read the image.'); };
    img.src = url;
  }
  private fail(msg: string): void {
    this.uploadError.set(msg);
    this.toast.add({ severity: 'error', summary: 'Invalid signature', detail: msg, life: 4000 });
    setTimeout(() => this.uploadError.set(null), 4000);
  }
  removeFile(): void { this.file = null; this.filePreview.set(null); this.uploadError.set(null); }

  async submit(): Promise<void> {
    if (!this.valid() || this.saving()) return;
    this.saving.set(true);
    try {
      let id = this.editing?.id;
      if (this.editing) {
        await this.api.patchSignatory(id!, { full_name: this.fullName.trim(), designation: this.designation.trim(), ...(this.isDefault && !this.editing.is_default ? { is_default: true } : {}) });
      } else {
        const created = await this.api.createSignatory({ full_name: this.fullName.trim(), designation: this.designation.trim(), is_default: this.isDefault });
        id = created.id;
      }
      if (this.file && id) await this.api.uploadSignature(id, this.file);
      this.toast.add({ severity: 'success', summary: this.editing ? 'Signatory updated' : 'Signatory added', life: 3000 });
      this.saved.emit();
    } catch (e) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: (e as { error?: { error?: { message?: string } } })?.error?.error?.message ?? 'Could not save.', life: 4000 });
    } finally { this.saving.set(false); }
  }

  close(): void { this.closed.emit(); }
  initials(): string { return this.fullName.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase() || '—'; }
}
