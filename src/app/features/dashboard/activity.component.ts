// src/app/features/dashboard/activity.component.ts
// M6.5 "See all activity" page (/admin/activity, mockup 04). Expanded activity
// feed with type-filter chips. Sourced from the dashboard summary feed (the
// backend packet defines no separate activity endpoint), filtered client-side.
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardApiService, type ActivityEvent, type ActivityType } from '../../core/api/dashboard.api.service';
import { certificatesShown, shownSummary } from '../../core/tenant/certificates';
import { activityLink } from './activity-links';

interface Chip {
  key: ActivityType | 'all';
  label: string;
}

@Component({
  selector: 'app-activity',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './activity.component.html',
  styleUrls: ['./dashboard.component.scss', './activity.component.scss'],
})
export class ActivityComponent {
  private readonly api = inject(DashboardApiService);

  protected readonly events = signal<ActivityEvent[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly filter = signal<ActivityType | 'all'>('all');

  protected readonly chips: Chip[] = [
    { key: 'all', label: 'All' },
    { key: 'enrolment_created', label: 'Enrolments' },
    { key: 'course_completed', label: 'Completions' },
    ...(certificatesShown() ? [{ key: 'certificate_issued' as const, label: 'Certificates' }] : []), // SW56
    { key: 'quiz_passed', label: 'Quiz passed' },
    { key: 'quiz_failed', label: 'Quiz failed' },
  ];

  protected readonly visible = computed<ActivityEvent[]>(() => {
    const f = this.filter();
    const all = this.events();
    return f === 'all' ? all : all.filter((e) => e.type === f);
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(false);
    try {
      const s = shownSummary(await this.api.getSummary());
      this.events.set(s.activity_feed ?? []);
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  protected setFilter(k: ActivityType | 'all'): void {
    this.filter.set(k);
  }
  protected count(k: ActivityType | 'all'): number {
    return k === 'all' ? this.events().length : this.events().filter((e) => e.type === k).length;
  }

  protected activityText(e: ActivityEvent): string {
    switch (e.type) {
      case 'enrolment_created': return `${e.actor_display_name} enrolled in ${e.subject_title}`;
      case 'course_completed': return `${e.actor_display_name} completed ${e.subject_title}`;
      case 'certificate_issued': return `${e.actor_display_name} earned a certificate for ${e.subject_title}`;
      case 'quiz_passed': return `${e.actor_display_name} passed the quiz for ${e.subject_title}`;
      case 'quiz_failed': return `${e.actor_display_name} failed the quiz for ${e.subject_title}`;
      default: return e.subject_title;
    }
  }
  /** LF24: same link as the dashboard feed (a certificate opens the report with its preview open). */
  protected readonly activityLink = activityLink;
  protected relativeTime(iso: string): string {
    const secs = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (secs < 45) return 'just now';
    if (secs < 3600) { const m = Math.max(1, Math.round(secs / 60)); return `${m} minute${m === 1 ? '' : 's'} ago`; }
    if (secs < 86_400) { const h = Math.round(secs / 3600); return `${h} hour${h === 1 ? '' : 's'} ago`; }
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
}
