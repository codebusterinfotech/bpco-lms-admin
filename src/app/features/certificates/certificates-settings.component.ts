// src/app/features/certificates/certificates-settings.component.ts
import { Component, HostListener, DestroyRef, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { reasonOf } from '../../core/api/api-error';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { CertificatesApiService, CertTemplate, CertWaitingSummary, Signatory } from '../../core/api/certificates.api.service';

/** LF6 A4: how often the page checks while waiting certificates are issued, and for how long at most. */
const WATCH_EVERY_MS = 3000;
const WATCH_FOR_MS = 120_000;
import { SignatoryModalComponent } from './signatory-modal.component';

/** M6 mockup 01 — Tenant Settings → Certificates. Template form + live preview + signatories. */
@Component({
  selector: 'app-certificates-settings',
  imports: [FormsModule, SignatoryModalComponent, ConfirmDialog],
  templateUrl: './certificates-settings.component.html',
  styleUrl: './certificates-settings.component.scss',
})
export class CertificatesSettingsComponent implements OnInit {
  private api = inject(CertificatesApiService);
  private toast = inject(MessageService);
  private confirm = inject(ConfirmationService);
  private destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly template = signal<CertTemplate | null>(null);
  readonly signatories = signal<Signatory[]>([]);
  readonly showArchived = signal(false);
  readonly previewTs = signal(Date.now());
  readonly menuFor = signal<string | null>(null);
  readonly modalOpen = signal(false);
  readonly editing = signal<Signatory | null>(null);
  /** LF6: waiting / failed certificates for the notice; null when the count could not be loaded (A7). */
  readonly waiting = signal<CertWaitingSummary | null>(null);
  /** LF6 A4: waiting certificates are being issued after a fix. */
  readonly issuing = signal(false);
  private readonly defaultSelect = viewChild<ElementRef<HTMLSelectElement>>('defaultSelect');
  private watchTimer: ReturnType<typeof setTimeout> | null = null;

  // editable form state (plain fields for dirty tracking)
  title = ''; subtitle = ''; secondary = ''; color = '#0F172A'; defaultSigId = '';
  private original = { title: '', subtitle: '', secondary: '', color: '', defaultSigId: '' };

  async ngOnInit(): Promise<void> {
    this.destroyRef.onDestroy(() => { if (this.watchTimer) clearTimeout(this.watchTimer); });
    await Promise.all([this.loadTemplate(), this.loadSignatories(), this.loadWaiting()]);
    this.loading.set(false);
    const w = this.waiting();
    if (w && (w.issuing || (w.waiting > 0 && this.hasDefault()))) this.watchIssuing(w);
  }

  // ---- waiting certificates (LF6) ----
  private async loadWaiting(): Promise<CertWaitingSummary | null> {
    try { this.waiting.set(await this.api.waitingSummary()); }
    catch { this.waiting.set(null); }
    return this.waiting();
  }

  /** After a fix (default signatory saved): the API issues the waiting certificates in the background. */
  private async afterFix(): Promise<void> {
    const before = this.waiting();
    const now = await this.loadWaiting();
    if (before && before.waiting > 0 && now && this.hasDefault()) this.watchIssuing(before);
  }

  /** A4: checks until the run is done, then says how many were issued. */
  private watchIssuing(start: CertWaitingSummary): void {
    if (this.issuing()) return;
    this.issuing.set(true);
    const until = Date.now() + WATCH_FOR_MS;
    const tick = async () => {
      const w = await this.loadWaiting();
      if (w && (w.issuing || (w.waiting > 0 && this.hasDefault())) && Date.now() < until) {
        this.watchTimer = setTimeout(tick, WATCH_EVERY_MS);
        return;
      }
      this.watchTimer = null;
      this.issuing.set(false);
      if (!w) return;
      const newlyFailed = Math.max(0, w.failed - start.failed);
      const issued = Math.max(0, start.waiting - w.waiting - newlyFailed);
      if (!issued && !newlyFailed) return;
      this.toast.add({
        severity: newlyFailed ? 'warn' : 'success',
        summary: `${issued} certificate${issued === 1 ? '' : 's'} issued`,
        detail: newlyFailed ? `${newlyFailed} could not be issued yet. We retry them every day.` : 'Learners have been notified.',
        life: 4000,
      });
    };
    void tick();
  }

  /** A3 / A3b button: add the first signatory, or point at the default picker. */
  fixWaiting(): void {
    if (this.activeSignatories().length === 0) { this.openAdd(); return; }
    const el = this.defaultSelect()?.nativeElement;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus();
  }

  plural(n: number, one: string, many: string): string { return n === 1 ? one : many; }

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
      const defaultChanged = this.defaultSigId !== this.original.defaultSigId;
      const t = await this.api.patchTemplate(body);
      this.template.set(t);
      this.snapshot();
      if (defaultChanged) { await this.loadSignatories(); void this.afterFix(); }
      this.previewTs.set(Date.now());
      this.toast.add({ severity: 'success', summary: 'Template saved', detail: `Version ${t.version}`, life: 3000 });
    } catch (e) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: this.err(e, 'Could not save.'), life: 4000 });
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
  /** The window stays open (signatory saved, image refused): reload behind it, and start the waiting watch. */
  async onModalChanged(): Promise<void> { await Promise.all([this.loadSignatories(), this.loadTemplate()]); this.previewTs.set(Date.now()); void this.afterFix(); }
  async onModalSaved(): Promise<void> { this.modalOpen.set(false); await Promise.all([this.loadSignatories(), this.loadTemplate()]); this.previewTs.set(Date.now()); void this.afterFix(); }

  toggleMenu(id: string): void { this.menuFor.update((m) => (m === id ? null : id)); }

  async makeDefault(s: Signatory): Promise<void> {
    this.menuFor.set(null);
    try { await this.api.patchSignatory(s.id, { is_default: true }, { ownMessage: true }); await Promise.all([this.loadSignatories(), this.loadTemplate()]); this.previewTs.set(Date.now()); void this.afterFix(); }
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
  /** LF64: the API's real reason (errors come flat: { code, message }), else the fallback. */
  private err(e: unknown, fallback = 'Something went wrong.'): string { return reasonOf(e, fallback); }

  /** OP95: Escape does what clicking the backdrop does. */
  @HostListener('document:keydown.escape')
  onEscapeOp95(): void {
    if (this.menuFor()) this.menuFor.set(null);
  }
}
