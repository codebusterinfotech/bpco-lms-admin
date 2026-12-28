// src/app/features/cohorts/cohorts.component.ts
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { pageWindow } from '../../shared/format/page-window';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';
import { CohortDto, CohortsApiService } from '../../core/api/cohorts.api.service';
import * as dates from '../../shared/format/dates';
import { archiveCohortMessage } from '../../shared/people-labels';

type SortKey = 'name' | 'memberCount' | 'createdAt';
type SortDir = 'asc' | 'desc';

interface SelectOption<T> {
  label: string;
  value: T;
}

const SORT_FIELD: Record<SortKey, string> = {
  name: 'name',
  memberCount: 'memberCount',
  createdAt: 'createdAt',
};

/**
 * Cohorts list (Module 2). Matches admin-ui-packet/mockups/cohorts-list-desktop.html.
 * Server-side search/status-filter/sort/paginate via GET /cohorts.
 */
@Component({
  selector: 'app-cohorts',
  imports: [SelectAutoFilterDirective, FormsModule, RouterLink, Select, ConfirmDialog],
  templateUrl: './cohorts.component.html',
  styleUrl: './cohorts.component.scss',
})
export class CohortsComponent {
  private api = inject(CohortsApiService);
  private confirm = inject(ConfirmationService);

  readonly statusOptions: SelectOption<string>[] = [
    { label: 'Active', value: 'active' },
    { label: 'Archived', value: 'archived' },
    { label: 'All', value: 'all' },
  ];
  readonly pageSizeOptions: SelectOption<number>[] = [
    { label: '25 per page', value: 25 },
    { label: '50 per page', value: 50 },
    { label: '100 per page', value: 100 },
  ];

  readonly search = signal('');
  readonly statusFilter = signal('active');
  readonly sortKey = signal<SortKey>('name');
  readonly sortDir = signal<SortDir>('asc');
  readonly pageSize = signal(25);
  readonly page = signal(1);

  readonly rows = signal<CohortDto[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly openMenuId = signal<string | null>(null);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly rangeStart = computed(() => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1));
  readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  readonly pageNumbers = computed(() => pageWindow(this.page(), this.totalPages()));

  constructor() {
    effect(() => {
      const query = {
        page: this.page(),
        pageSize: this.pageSize(),
        sort: `${SORT_FIELD[this.sortKey()]}:${this.sortDir()}`,
        q: this.search().trim() || undefined,
        status: this.statusFilter(),
      };
      void this.load(query);
    });
  }

  private async load(query: Record<string, unknown>): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.list(query);
      this.rows.set(res.items);
      this.total.set(res.totalItems);
      this.error.set(null);
    } catch {
      this.error.set('Could not load cohorts.');
    } finally {
      this.loading.set(false);
    }
  }

  formatDate(iso: string): string {
    return dates.formatDate(iso); // LF44
  }

  onSearch(v: string): void { this.search.set(v); this.page.set(1); }
  clearSearch(): void { this.search.set(''); this.page.set(1); }
  setStatus(v: string): void { this.statusFilter.set(v); this.page.set(1); }
  toggleSort(key: SortKey): void {
    if (this.sortKey() === key) this.sortDir.update((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { this.sortKey.set(key); this.sortDir.set('asc'); }
  }
  setPageSize(v: number): void { this.pageSize.set(v); this.page.set(1); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) this.page.set(p); }
  toggleMenu(id: string): void { this.openMenuId.update((c) => (c === id ? null : id)); }

  archive(c: CohortDto): void {
    this.openMenuId.set(null);
    this.confirm.confirm({
      header: 'Archive cohort?',
      message: archiveCohortMessage(c.name),
      acceptLabel: 'Archive',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.api.archive(c.id);
          await this.refresh();
        } catch {
          /* surfaced elsewhere */
        }
      },
    });
  }

  private async refresh(): Promise<void> {
    await this.load({
      page: this.page(),
      pageSize: this.pageSize(),
      sort: `${SORT_FIELD[this.sortKey()]}:${this.sortDir()}`,
      q: this.search().trim() || undefined,
      status: this.statusFilter(),
    });
  }
}
