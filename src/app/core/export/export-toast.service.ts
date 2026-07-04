// src/app/core/export/export-toast.service.ts
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ReportsApiService, ExportRow } from '../api/reports.api.service';

export type ExportToastKind = 'pending' | 'ready' | 'truncated' | 'failed';

export interface ExportToast {
  id: string;
  kind: ExportToastKind;
  title: string;
  message: string;
  reportType: string;
  filters: Record<string, unknown>;
  export?: ExportRow;
  /** Optional page-supplied handler for the "Adjust filters" CTA (truncated variant). */
  onAdjustFilters?: () => void;
}

const AUTO_DISMISS_MS = 15_000;
const ROW_CAP = 100_000;

/**
 * M5 §5 / mockup 14 — CSV export lifecycle toasts. Report pages call `run()`
 * with their current filters; this drives the create → ready/truncated/failed
 * toast, Download, Retry and View-in-list actions.
 */
@Injectable({ providedIn: 'root' })
export class ExportToastService {
  private api = inject(ReportsApiService);
  private router = inject(Router);

  readonly toasts = signal<ExportToast[]>([]);
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private seq = 0;

  private uid(): string { return `et-${Date.now()}-${this.seq++}`; }

  private push(t: ExportToast): void {
    // Keep at most 3 visible (oldest drops off), like the mockup stack.
    this.toasts.update((list) => [...list, t].slice(-3));
    if (t.kind === 'ready') {
      const timer = setTimeout(() => this.dismiss(t.id), AUTO_DISMISS_MS);
      this.timers.set(t.id, timer);
    }
  }

  dismiss(id: string): void {
    const timer = this.timers.get(id);
    if (timer) { clearTimeout(timer); this.timers.delete(id); }
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  /** Generate an export and show the appropriate toast. */
  async run(reportType: string, filters: Record<string, unknown>, opts?: { label?: string; onAdjustFilters?: () => void }): Promise<void> {
    const label = opts?.label ?? this.prettyType(reportType);
    try {
      const row = await this.api.createExport(reportType, filters);
      if (row.status === 'failed') {
        this.push({
          id: this.uid(), kind: 'failed', reportType, filters,
          title: 'Export failed',
          message: `Worker error while generating ${row.filename ?? label + '.csv'}. Try again or contact support if this keeps happening.`,
          export: row,
        });
        return;
      }
      if (row.truncated) {
        this.push({
          id: this.uid(), kind: 'truncated', reportType, filters,
          title: 'Export ready',
          message: `Row cap of ${ROW_CAP.toLocaleString()} was hit. Some rows are not in this file. Narrow your filters to get complete data.`,
          export: row, onAdjustFilters: opts?.onAdjustFilters,
        });
        return;
      }
      this.push({
        id: this.uid(), kind: 'ready', reportType, filters,
        title: 'Export ready',
        message: `${row.filename ?? label + '.csv'} · ${(row.row_count ?? 0).toLocaleString()} rows`,
        export: row,
      });
    } catch (e) {
      const err = e as { error?: { message?: string } };
      this.push({
        id: this.uid(), kind: 'failed', reportType, filters,
        title: 'Export failed',
        message: err?.error?.message ?? 'Could not start the export. Try again or contact support.',
      });
    }
  }

  async download(t: ExportToast): Promise<void> {
    if (!t.export) return;
    try {
      await this.api.downloadFile(t.export.id, t.export.filename ?? `${t.reportType}.csv`);
      this.dismiss(t.id);
    } catch {
      // download failed → replace with a failed toast
      this.dismiss(t.id);
      this.push({
        id: this.uid(), kind: 'failed', reportType: t.reportType, filters: t.filters,
        title: 'Download failed', message: 'The export may have expired. Try regenerating it.',
      });
    }
  }

  async retry(t: ExportToast): Promise<void> {
    this.dismiss(t.id);
    await this.run(t.reportType, t.filters, { onAdjustFilters: t.onAdjustFilters });
  }

  adjustFilters(t: ExportToast): void {
    this.dismiss(t.id);
    if (t.onAdjustFilters) t.onAdjustFilters();
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  viewInList(t: ExportToast): void {
    this.dismiss(t.id);
    void this.router.navigate(['/reports'], { fragment: 'recent-exports' });
  }

  private prettyType(t: string): string {
    return t.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
}
