// src/app/features/settings/settings.component.ts
import { certificatesShown } from '../../core/tenant/certificates';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { reasonOf } from '../../core/api/api-error';
import { MessageService } from 'primeng/api';
import { TenantSettingsApiService, TenantSettings } from '../../core/api/tenant-settings.api.service';
import { formatBytes, tooLargeMessage, withinLimit } from '../../core/upload/upload-limits';
import { UploadLimitsStore } from '../../core/upload/upload-limits.store';
import { QuizSettings } from '../../core/api/course.types';
import { QuizSettingsFieldsComponent } from '../../shared/components/quiz-settings-fields/quiz-settings-fields.component';
import { timeZoneOptions } from '../../shared/format/time-zones';
import { displayName } from '../../core/brand/brand';

/**
 * Tenant Settings — master switches. Starts with course-content policies;
 * branding & the rest of the tenant configuration land here as they're built.
 */
@Component({
  selector: 'app-settings',
  imports: [QuizSettingsFieldsComponent, Select, FormsModule],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  /** SW60: the name people see, the client's when one is set. */
  protected readonly product = displayName();
  /** SW56: false = nothing here names certificates. */
  protected readonly certificates = certificatesShown();
  private api = inject(TenantSettingsApiService);
  private toast = inject(MessageService);
  private uploadLimits = inject(UploadLimitsStore);

  readonly loading = signal(true);
  readonly saving = signal(false);
  /** Inline message for the retention field; cleared on a successful save. */
  readonly retentionError = signal<string | null>(null);
  readonly settings = signal<TenantSettings | null>(null);
  readonly logoBusy = signal(false);
  /** Cache-buster so the <img> refetches after upload/remove. */
  readonly logoTs = signal(Date.now());
  /** OP174: every zone, searchable; the saved one is always in the list. */
  readonly zoneOptions = computed(() => timeZoneOptions(this.settings()?.time_zone));

  logoSrc(): string | null {
    const url = this.settings()?.logo_url;
    return url ? `${url}?_v=${this.logoTs()}` : null;
  }

  async ngOnInit(): Promise<void> {
    void this.uploadLimits.load(); // LF83: live upload limits
    try {
      this.settings.set(await this.api.get());
    } catch {
      this.settings.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  /** Cap shown in the help text — bound so the copy tracks the constant. */
  get logoMaxLabel(): string { return formatBytes(this.uploadLimits.limits().tenantLogo); }

  async onLogoInput(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // allow re-selecting the same file
    if (!file || this.logoBusy()) return;
    if (!['image/png', 'image/svg+xml'].includes(file.type)) {
      this.toast.add({ severity: 'error', summary: 'Invalid logo', detail: 'The logo must be a PNG or SVG file.', life: 4000 });
      return;
    }
    const max = this.uploadLimits.limits().tenantLogo;
    if (!withinLimit(file, max)) {
      this.toast.add({
        severity: 'error',
        summary: 'Logo too large',
        detail: tooLargeMessage(file, max, 'The logo'),
        life: 5000,
      });
      return;
    }
    this.logoBusy.set(true);
    try {
      const r = await this.api.uploadLogo(file);
      this.settings.update((s) => (s ? { ...s, logo_url: r.logo_url } : s));
      this.logoTs.set(Date.now());
      this.toast.add({ severity: 'success', summary: 'Logo updated', detail: this.certificates ? 'New certificates will render it top-left. Re-issue older ones to refresh them.' : undefined, life: 4500 });
    } catch (err) {
      const msg = reasonOf(err, 'Could not upload the logo.');
      this.toast.add({ severity: 'error', summary: 'Upload failed', detail: msg, life: 4000 });
    } finally {
      this.logoBusy.set(false);
    }
  }

  async removeLogo(): Promise<void> {
    if (this.logoBusy() || !this.settings()?.logo_url) return;
    this.logoBusy.set(true);
    try {
      await this.api.removeLogo();
      this.settings.update((s) => (s ? { ...s, logo_url: null } : s));
      this.toast.add({ severity: 'success', summary: 'Logo removed', life: 3000 });
    } catch (err) {
      const msg = (err as { error?: { message?: string } })?.error?.message ?? 'Could not remove the logo.';
      this.toast.add({ severity: 'error', summary: 'Remove failed', detail: msg, life: 4000 });
    } finally {
      this.logoBusy.set(false);
    }
  }

  /**
   * Persist the Bunny retention window. Validated here as well as server-side so
   * an out-of-range value is explained next to the field instead of surfacing as
   * a 400, and the previous value is restored if the save fails.
   */
  async saveRetentionDays(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const prev = this.settings();
    if (!prev || this.saving()) return;

    const days = Math.floor(Number(input.value));
    if (!Number.isFinite(days) || days < 1 || days > 3650) {
      this.retentionError.set('Enter a whole number of days between 1 and 3650.');
      input.value = String(prev.bunny_video_delete_after_days);
      return;
    }
    if (days === prev.bunny_video_delete_after_days) {
      this.retentionError.set(null);
      return;
    }

    this.retentionError.set(null);
    this.saving.set(true);
    try {
      this.settings.set(await this.api.patch({ bunny_video_delete_after_days: days }));
      this.toast.add({
        severity: 'success',
        summary: 'Retention updated',
        detail: `Files of deleted content are now removed after ${days} day${days === 1 ? '' : 's'}.`,
        life: 4000,
      });
    } catch (err) {
      this.settings.set(prev);
      input.value = String(prev.bunny_video_delete_after_days);
      this.retentionError.set(reasonOf(err, 'Could not save the retention period.'));
    } finally {
      this.saving.set(false);
    }
  }

  /**
   * OP160 step 11 (user 2b): workspace Quiz defaults. Each finished change saves at once, like a
   * quiz's own Quiz configuration; on failure the saved values come back with the reason.
   */
  async saveQuizDefaults(patch: Partial<QuizSettings>): Promise<void> {
    const prev = this.settings();
    if (!prev || this.saving()) return;
    this.saving.set(true);
    this.settings.set({ ...prev, quiz_defaults: { ...prev.quiz_defaults, ...patch } });
    try {
      this.settings.set(await this.api.patch({ quiz_defaults: patch }));
      this.toast.add({ severity: 'success', summary: 'Quiz defaults saved', detail: 'New quizzes will start with these settings.', life: 3000 });
    } catch (err) {
      this.settings.set(prev);
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: reasonOf(err, 'Could not save the quiz defaults.'), life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }

  /** OP174: the workspace time zone. Saved at once; on failure the saved zone comes back with the reason. */
  async saveTimeZone(zone: string): Promise<void> {
    const prev = this.settings();
    if (!prev || this.saving() || !zone || zone === prev.time_zone) return;
    this.saving.set(true);
    this.settings.set({ ...prev, time_zone: zone });
    try {
      this.settings.set(await this.api.patch({ time_zone: zone }));
      this.toast.add({ severity: 'success', summary: 'Time zone saved', detail: `Unlock dates now open at 12:00 AM, ${zone} time.`, life: 4000 });
    } catch (err) {
      this.settings.set(prev);
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: reasonOf(err, 'Could not save the time zone.'), life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }

  /** "Require two-factor for admins" (DEC-24). Optimistic, rolled back on failure. */
  async toggleRequireAdmin2fa(e: Event): Promise<void> {
    const on = (e.target as HTMLInputElement).checked;
    const prev = this.settings();
    if (!prev || this.saving()) return;
    this.saving.set(true);
    this.settings.set({ ...prev, require_admin_2fa: on });
    try {
      this.settings.set(await this.api.patch({ require_admin_2fa: on }));
      this.toast.add({
        severity: 'success',
        summary: on ? 'Two-factor now required for admins' : 'Two-factor no longer required',
        detail: on
          ? 'Admins without two-factor must set it up before using the admin app.'
          : 'Admins can choose whether to use two-factor.',
        life: 4000,
      });
    } catch (err) {
      this.settings.set(prev);
      const msg = reasonOf(err, 'Could not save the setting.');
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: msg, life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }

  async toggleLessonDelete(e: Event): Promise<void> {
    const on = (e.target as HTMLInputElement).checked;
    const prev = this.settings();
    if (!prev || this.saving()) return;
    this.saving.set(true);
    // Optimistic flip; roll back on failure.
    this.settings.set({ ...prev, allow_lesson_delete_with_progress: on });
    try {
      this.settings.set(await this.api.patch({ allow_lesson_delete_with_progress: on }));
      this.toast.add({
        severity: 'success',
        summary: on ? 'Lesson deletion with progress enabled' : 'Lesson deletion with progress disabled',
        detail: on
          ? 'Admins can now delete lessons learners have started — after an explicit confirmation.'
          : 'Lessons with learner progress can no longer be deleted.',
        life: 4000,
      });
    } catch (err) {
      this.settings.set(prev);
      const msg = reasonOf(err, 'Could not save the setting.');
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: msg, life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }
}
