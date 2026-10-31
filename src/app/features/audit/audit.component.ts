// src/app/features/audit/audit.component.ts
import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { AuditApiService, AuditLogPage } from '../../core/api/audit.api.service';
import { auditDetail, readable } from './audit-view';

/** The areas that write audit rows today (common/services/audit.service.ts in the API). */
const CATEGORIES = ['user', 'department', 'cohort', 'course', 'module', 'lesson', 'quiz', 'certificate'];

/**
 * Audit log: who did what in this workspace, newest first. Read-only, admins only.
 * States: loading, could not load (with retry), nothing yet, no match for the filters.
 */
@Component({
  selector: 'app-audit',
  imports: [DatePipe],
  templateUrl: './audit.component.html',
  styleUrl: './audit.component.scss',
})
export class AuditComponent implements OnInit, OnDestroy {
  private api = inject(AuditApiService);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  /** Only the newest request may fill the table, so a slow old answer cannot overwrite it. */
  private latest = 0;

  readonly categories = CATEGORIES.map((value) => ({ value, label: readable(value) }));
  readonly readable = readable;
  readonly detail = auditDetail;

  readonly result = signal<AuditLogPage | null>(null);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly openId = signal<string | null>(null);

  readonly q = signal('');
  readonly category = signal('');
  readonly from = signal('');
  readonly to = signal('');
  readonly page = signal(1);

  readonly filtered = computed(() => !!(this.q().trim() || this.category() || this.from() || this.to()));
  readonly rangeWrong = computed(() => !!this.from() && !!this.to() && this.from() > this.to());

  ngOnInit(): void {
    void this.load();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  async load(): Promise<void> {
    if (this.rangeWrong()) return;
    const ticket = ++this.latest;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const res = await this.api.list({
        page: this.page(),
        q: this.q().trim(),
        category: this.category(),
        from: this.from(),
        to: this.to(),
      });
      if (ticket !== this.latest) return;
      this.result.set(res);
      this.openId.set(null);
    } catch {
      if (ticket === this.latest) this.failed.set(true);
    } finally {
      if (ticket === this.latest) this.loading.set(false);
    }
  }

  onSearch(value: string): void {
    this.q.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.applyFilters(), 300);
  }

  /** A changed filter starts from the first page, so it never lands on an empty one. */
  applyFilters(): void {
    this.page.set(1);
    void this.load();
  }

  clearFilters(): void {
    this.q.set('');
    this.category.set('');
    this.from.set('');
    this.to.set('');
    this.applyFilters();
  }

  goTo(page: number): void {
    this.page.set(page);
    void this.load();
  }

  toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }
}
