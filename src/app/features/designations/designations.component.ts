// src/app/features/designations/designations.component.ts
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { personNumberText } from '../../core/tenant/person-number';
import { DesignationAssignments, PlaceDto, UserDesignationsApiService } from '../../core/api/user-designations.api.service';
import { pageWindow } from '../../shared/format/page-window';
import { SelectAutoFilterDirective } from '../../shared/select-auto-filter.directive';

type Row = DesignationAssignments['items'][number];

/** SW48: who holds which designation in which place. The changes are made on the person's page. */
@Component({
  selector: 'app-designations',
  imports: [FormsModule, RouterLink, Select, SelectAutoFilterDirective],
  templateUrl: './designations.component.html',
  // The list looks like the other lists of the admin app.
  styleUrls: ['../cohorts/cohorts.component.scss', './designations.component.scss'],
})
export class DesignationsComponent {
  protected readonly numberText = personNumberText(); // SW53
  private api = inject(UserDesignationsApiService);
  private designationsApi = inject(DesignationsApiService);

  readonly showOptions = [
    { label: 'All people', value: 'any' },
    { label: 'With a designation', value: 'with' },
    { label: 'With several', value: 'several' },
    { label: 'Without one', value: 'none' },
  ];
  readonly pageSizeOptions = [25, 50, 100].map((n) => ({ label: `${n} per page`, value: n }));
  readonly designationOptions = signal<{ label: string; value: number | null }[]>([{ label: 'Any designation', value: null }]);

  readonly typed = signal('');
  readonly q = signal('');
  readonly designationId = signal<number | null>(null);
  readonly show = signal('any');
  readonly page = signal(1);
  readonly pageSize = signal(25);

  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly loading = signal(true);
  readonly failed = signal(false);

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  readonly rangeStart = computed(() => (this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1));
  readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  readonly pageNumbers = computed(() => pageWindow(this.page(), this.totalPages()));

  private timer: ReturnType<typeof setTimeout> | null = null;
  private loadNo = 0;

  constructor() {
    this.designationsApi.list()
      .then((r) => this.designationOptions.update((o) => [...o, ...r.items.map((d) => ({ label: d.name, value: d.id }))]))
      .catch(() => { /* the list still works without this filter */ });
    effect(() => {
      void this.load({ q: this.q(), designationId: this.designationId(), show: this.show(), page: this.page(), pageSize: this.pageSize() });
    });
    inject(DestroyRef).onDestroy(() => { if (this.timer) clearTimeout(this.timer); });
  }

  retry(): void {
    void this.load({ q: this.q(), designationId: this.designationId(), show: this.show(), page: this.page(), pageSize: this.pageSize() });
  }

  private async load(query: Parameters<UserDesignationsApiService['overview']>[0]): Promise<void> {
    const no = ++this.loadNo;
    this.loading.set(true);
    try {
      const res = await this.api.overview(query);
      if (no !== this.loadNo) return;
      this.rows.set(res.items);
      this.total.set(res.totalItems);
      this.failed.set(false);
    } catch {
      if (no === this.loadNo) this.failed.set(true);
    } finally {
      if (no === this.loadNo) this.loading.set(false);
    }
  }

  onSearch(text: string): void {
    this.typed.set(text);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.q.set(text.trim()); this.page.set(1); }, 300);
  }
  setDesignation(v: number | null): void { this.designationId.set(v); this.page.set(1); }
  setShow(v: string): void { this.show.set(v); this.page.set(1); }
  setPageSize(v: number): void { this.pageSize.set(v); this.page.set(1); }
  goTo(p: number): void { if (p >= 1 && p <= this.totalPages()) this.page.set(p); }
  where(p: PlaceDto): string { return [p.kind, ...p.path].join(' › '); }
}
