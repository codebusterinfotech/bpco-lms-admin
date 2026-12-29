// src/app/features/notifications/notifications-settings.component.ts
import { certificatesShown } from '../../core/tenant/certificates';
import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NotificationSetting, NotificationsApiService } from '../../core/api/notifications.api.service';
import { apiError } from '../../core/api/api-error';
import { HelpTipComponent } from '../../shared/components/help-tip/help-tip.component';
import { displayName } from '../../core/brand/brand';

/**
 * LF15: workspace "Notification settings". The admin switches each notice type the app sends on
 * or off for everyone in the workspace; mandatory types stay on.
 */
@Component({
  selector: 'app-notifications-settings',
  imports: [HelpTipComponent, NgTemplateOutlet],
  templateUrl: './notifications-settings.component.html',
  styleUrl: './notifications-settings.component.scss',
})
export class NotificationsSettingsComponent {
  /** SW60: the name people see, the client's when one is set. */
  protected readonly product = displayName();
  private readonly api = inject(NotificationsApiService);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly items = signal<NotificationSetting[]>([]);
  protected readonly saving = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);

  protected readonly learnerItems = computed(() => this.items().filter((i) => i.audience === 'learner'));
  protected readonly adminItems = computed(() => this.items().filter((i) => i.audience === 'admin'));

  protected readonly mandatoryHelp =
    `This notice is always sent, because the person needs it${certificatesShown() ? ' (for example to find their certificate)' : ''}. It cannot be switched off.`;

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const { items } = await this.api.settings();
      this.items.set(certificatesShown() ? items : items.filter((i) => !i.event_key.startsWith('certificate'))); // SW56
    } catch (err) {
      this.loadError.set(apiError(err).message ?? 'Could not load the notification settings.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async toggle(item: NotificationSetting): Promise<void> {
    if (item.mandatory || this.saving()) return;
    const next = !item.in_app_enabled;
    this.saveError.set(null);
    this.saving.set(item.event_key);
    this.setLocal(item.event_key, next);
    try {
      await this.api.setSetting(item.event_key, next);
    } catch (err) {
      this.setLocal(item.event_key, !next); // put it back
      this.saveError.set(`"${item.label}" was not saved: ${apiError(err).message ?? 'please try again.'}`);
    } finally {
      this.saving.set(null);
    }
  }

  private setLocal(key: string, on: boolean): void {
    this.items.update((list) => list.map((i) => (i.event_key === key ? { ...i, in_app_enabled: on } : i)));
  }
}
