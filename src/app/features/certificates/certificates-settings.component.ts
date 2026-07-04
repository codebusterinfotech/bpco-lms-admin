// src/app/features/certificates/certificates-settings.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { CertificatesApiService, CertTemplate, Signatory } from '../../core/api/certificates.api.service';
import { SignatoryModalComponent } from './signatory-modal.component';

/** M6 mockup 01 — Tenant Settings → Certificates. Template form + live preview + signatories. */
@Component({
  selector: 'app-certificates-settings',
  imports: [FormsModule, SignatoryModalComponent],
  templateUrl: './certificates-settings.component.html',
  styleUrl: './certificates-settings.component.scss',
})
export class CertificatesSettingsComponent implements OnInit {
  private api = inject(CertificatesApiService);
  private toast = inject(MessageService);
  private confirm = inject(ConfirmationService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly template = signal<CertTemplate | null>(null);
  readonly signatories = signal<Signatory[]>([]);
  readonly showArchived = signal(false);
  readonly previewTs = signal(Date.now());
  readonly menuFor = signal<string | null>(null);
  readonly modalOpen = signal(false);
  readonly editing = signal<Signatory | null>(null);

  // editable form state (plain fields for dirty tracking)
  title = ''; subtitle = ''; secondary = ''; color = '#0F172A'; defaultSigId = '';
  private original = { title: '', subtitle: '', secondary: '', color: '', defaultSigId: '' };

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadTemplate(), this.loadSignatories()]);
    this.loading.set(false);
  }

  private async loadTemplate(): Promise<void> {
    try {
      const t = await this.api.getTemplate();
      this.template.set(t);
      this.title = t.title; this.subtitle = t.subtitle ?? ''; this.secondary = t.secondary_line ?? '';
      this.color = t.primary_color_hex; this.defaultSigId = t.default_signatory?.id ?? '';
      this.snapshot();
    } catch { this.template.set(null); }
  }

  private async loadSignatories(): Promise<void> {
    try { this.signatories.set((await this.api.listSignatories(this.showArchived())).signatories); }
    catch { this.signatories.set([]); }
  }

  private snapshot(): void {
    this.original = { title: this.title, subtitle: this.subtitle, secondary: this.secondary, color: this.color, defaultSigId: this.defaultSigId };
  }

  // ---- dirty / validity (plain methods) ----
  isDirty(): boolean {
    return this.title !== this.original.title || this.subtitle !== this.original.subtitle ||
      this.secondary !== this.original.secondary || this.color !== this.original.color ||
      this.defaultSigId !== this.original.defaultSigId;
  }
  colorValid(): boolean { return /^#[0-9A-Fa-f]{6}$/.test(this.color); }
  titleValid(): boolean { const v = this.title.trim(); return v.length >= 1 && v.length <= 120; }
  canSave(): boolean { return this.isDirty() && this.titleValid() && this.colorValid() && !this.saving(); }

  activeSignatories(): Signatory[] { return this.signatories().filter((s) => !s.archived_at); }
  hasDefault(): boolean { return this.activeSignatories().some((s) => s.is_default); }

  async save(): Promise<void> {
    if (!this.canSave()) return;
    this.saving.set(true);
    try {
      const body: Record<string, unknown> = {
        title: this.title.trim(), subtitle: this.subtitle, secondary_line: this.secondary || null, primary_color_hex: this.color,
      };
      if (this.defaultSigId) body['default_signatory_id'] = this.defaultSigId;
      const t = await this.api.patchTemplate(body);
      this.template.set(t);
      this.snapshot();
      this.previewTs.set(Date.now());
      this.toast.add({ severity: 'success', summary: 'Template saved', detail: `Version ${t.version}`, life: 3000 });
    } catch (e) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: (e as { error?: { error?: { message?: string } } })?.error?.error?.message ?? 'Could not save.', life: 4000 });
    } finally { this.saving.set(false); }
  }

  cancel(): void {
    const t = this.template();
    if (!t) return;
    this.title = t.title; this.subtitle = t.subtitle ?? ''; this.secondary = t.secondary_line ?? '';
    this.color = t.primary_color_hex; this.defaultSigId = t.default_signatory?.id ?? '';
    this.snapshot();
  }

  previewSrc(): string { return this.api.previewUrl({ _v: String(this.previewTs()) }); }

  // ---- signatories ----
  toggleShowArchived(): void { this.showArchived.update((v) => !v); void this.loadSignatories(); }
  openAdd(): void { this.editing.set(null); this.modalOpen.set(true); }
  openEdit(s: Signatory): void { this.menuFor.set(null); this.editing.set(s); this.modalOpen.set(true); }
  async onModalSaved(): Promise<void> { this.modalOpen.set(false); await Promise.all([this.loadSignatories(), this.loadTemplate()]); this.previewTs.set(Date.now()); }

  toggleMenu(id: string): void { this.menuFor.update((m) => (m === id ? null : id)); }

  async makeDefault(s: Signatory): Promise<void> {
    this.menuFor.set(null);
    try { await this.api.patchSignatory(s.id, { is_default: true }); await Promise.all([this.loadSignatories(), this.loadTemplate()]); this.previewTs.set(Date.now()); }
    catch (e) { this.toast.add({ severity: 'error', summary: 'Failed', detail: this.err(e), life: 4000 }); }
  }

  archive(s: Signatory): void {
    this.menuFor.set(null);
    this.confirm.confirm({
      header: 'Archive signatory',
      message: `Archive ${s.full_name}? Existing certificates keep their snapshot; courses using them fall back to the default.`,
      acceptLabel: 'Archive', rejectLabel: 'Cancel', acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          const r = await this.api.archiveSignatory(s.id);
          await this.loadSignatories();
          const n = r.affected_course_overrides.length;
          this.toast.add({ severity: 'success', summary: 'Signatory archived', detail: n ? `${n} course override(s) fell back to default.` : undefined, life: 4000 });
        } catch (e) { this.toast.add({ severity: 'error', summary: 'Cannot archive', detail: this.err(e), life: 4000 }); }
      },
    });
  }

  // ---- display helpers ----
  initials(n: string): string { return n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase(); }
  avatarVariant(id: string): string { return ['', 'avatar-2', 'avatar-3'][(id.charCodeAt(0) + id.charCodeAt(id.length - 1)) % 3]; }
  private err(e: unknown): string { return (e as { error?: { error?: { message?: string } } })?.error?.error?.message ?? 'Something went wrong.'; }
}
