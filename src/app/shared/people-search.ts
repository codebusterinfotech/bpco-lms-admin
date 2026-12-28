// src/app/shared/people-search.ts
import { signal } from '@angular/core';
import type { UsersApiService } from '../core/api/users.api.service';
import type { UserDto } from '../core/api/org.types';

/** The most people a picker shows at once; the rest are found by searching. */
export const PEOPLE_SHOWN = 50;

/**
 * SW36: people for a picker, searched on the server. A workspace can have many thousands of people,
 * so a picker never loads them all: it shows the first 50 and asks again while the admin types.
 * The API finds a person by name, designation or employee ID, or by the whole email address.
 */
export class PeopleSearch {
  readonly people = signal<UserDto[]>([]);
  /** Everyone who matches, also those not shown. */
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly failed = signal(false);
  /** The search the shown people belong to. */
  readonly shownFor = signal('');
  private timer: ReturnType<typeof setTimeout> | null = null;
  private latest = 0;

  constructor(private readonly api: Pick<UsersApiService, 'list'>, private readonly status: string) {}

  /** Asks now. An older answer that comes in late is dropped. */
  async load(q = ''): Promise<void> {
    this.stop();
    const mine = ++this.latest;
    this.loading.set(true);
    try {
      const res = await this.api.list({ q: q.trim() || undefined, status: this.status, page: 1, pageSize: PEOPLE_SHOWN });
      if (mine !== this.latest) return;
      this.people.set(res.items);
      this.total.set(res.totalItems);
      this.failed.set(false);
    } catch {
      if (mine !== this.latest) return;
      this.people.set([]);
      this.total.set(0);
      this.failed.set(true);
    }
    this.shownFor.set(q.trim());
    this.loading.set(false);
  }

  /** Asks when the admin stops typing for a moment. */
  typed(q: string): void {
    this.stop();
    this.latest++;
    this.loading.set(true);
    this.timer = setTimeout(() => void this.load(q), 300);
  }

  /** Call when the screen closes. */
  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
