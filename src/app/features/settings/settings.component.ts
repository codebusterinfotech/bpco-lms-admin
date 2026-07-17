// src/app/features/settings/settings.component.ts
import { Component, OnInit, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { TenantSettingsApiService, TenantSettings } from '../../core/api/tenant-settings.api.service';

/**
 * Tenant Settings — master switches. Starts with course-content policies;
 * branding & the rest of the tenant configuration land here as they're built.
 */
@Component({
  selector: 'app-settings',
  imports: [],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  private api = inject(TenantSettingsApiService);
  private toast = inject(MessageService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly settings = signal<TenantSettings | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.settings.set(await this.api.get());
    } catch {
      this.settings.set(null);
    } finally {
      this.loading.set(false);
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
      const msg = (err as { error?: { message?: string } })?.error?.message ?? 'Could not save the setting.';
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: msg, life: 4000 });
    } finally {
      this.saving.set(false);
    }
  }
}
