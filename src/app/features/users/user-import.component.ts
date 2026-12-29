// src/app/features/users/user-import.component.ts
import { BillingLinkDirective } from '../../shared/billing-link.directive';
import { userLimitMessage } from '../../core/auth/workspace-limits';
import { AuthService } from '../../core/auth/auth.service';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { apiError } from '../../core/api/api-error';
import { ImportReport, ImportRowReport, ImportRowResult, ImportUserRow } from '../../core/api/org.types';
import { UsersApiService } from '../../core/api/users.api.service';
import { roleLabel } from '../../shared/people-labels';
import {
  downloadText,
  errorRowsTable,
  IMPORT_MAX_ROWS,
  parseCsv,
  ParsedSheet,
  rowsFromTable,
  SheetError,
  templateColumns,
  TEMPLATE_EXAMPLE,
  toCsv,
} from './user-import.parse';
import { displayName } from '../../core/brand/brand';

/** SW60: the start of the downloaded file names: "elevityhub", or the client's name ("bpco"). */
const filePrefix = (): string => displayName().toLowerCase().replace(/[^a-z0-9]+/g, '-');

type Step = 'choose' | 'checking' | 'preview' | 'importing' | 'done';

const RESULT_LABEL: Record<ImportRowResult, { preview: string; done: string; tone: string }> = {
  added_with_password: { preview: 'Will be added (password set)', done: 'Added (password set)', tone: 'ok' },
  invite_sent: { preview: 'Will get an invite', done: 'Invite sent', tone: 'ok' },
  existing_login_invited: { preview: 'Has a login: will get an invite', done: 'Has a login: invite sent', tone: 'info' },
  skipped: { preview: 'Skipped', done: 'Skipped', tone: 'muted' },
  error: { preview: 'Needs fixing', done: 'Not added', tone: 'error' },
};

/**
 * Import people from a CSV or Excel sheet — `/users/import` (BP-1.3, DEC-21).
 *
 * The file is read in the browser (Excel reader loaded only here) and the rows
 * are sent to POST /users/import: first as a check (dryRun) for the preview,
 * then for real. Rows with problems can be downloaded, fixed and uploaded again;
 * running the same sheet twice is safe.
 */
@Component({
  selector: 'app-user-import',
  imports: [RouterLink, BillingLinkDirective],
  templateUrl: './user-import.component.html',
  styleUrls: ['./user-invite.component.scss', './user-import.component.scss'],
})
export class UserImportComponent {
  private api = inject(UsersApiService);
  private router = inject(Router);
  private toast = inject(MessageService);
  private auth = inject(AuthService);

  /** User limit reached (BP-1.8): said upfront; the preview also marks rows over the limit. */
  protected readonly limitMessage = computed(() => userLimitMessage(this.auth.workspace()));
  protected readonly billingUrl = computed(() => this.auth.workspace()?.billingUrl ?? null);

  constructor() {
    void this.auth.loadWorkspaceStatus();
  }

  protected readonly MAX = IMPORT_MAX_ROWS;
  protected readonly step = signal<Step>('choose');
  protected readonly mustChange = signal(true);
  protected readonly fileName = signal<string | null>(null);
  protected readonly fileError = signal<string | null>(null);
  protected readonly sheet = signal<ParsedSheet | null>(null);
  protected readonly report = signal<ImportReport | null>(null);

  protected readonly hasPasswords = computed(() => (this.sheet()?.rows ?? []).some((r) => !!r.password));
  /** People the import will add (preview) or added (done). */
  protected readonly toAdd = computed(() => {
    const c = this.report()?.counts;
    return c ? c.added_with_password + c.invite_sent + c.existing_login_invited : 0;
  });
  protected readonly errorCount = computed(() => this.report()?.counts.error ?? 0);

  // ---- template downloads ----------------------------------------------------

  downloadCsvTemplate(): void {
    downloadText(`${filePrefix()}-people-template.csv`, toCsv([templateColumns(), TEMPLATE_EXAMPLE]));
  }

  async downloadExcelTemplate(): Promise<void> {
    const { default: writeXlsxFile } = await import('write-excel-file/browser');
    const header = templateColumns().map((value) => ({ value, fontWeight: 'bold' as const }));
    const example = TEMPLATE_EXAMPLE.map((value) => ({ value, type: String }));
    await writeXlsxFile([header, example], { columns: templateColumns().map(() => ({ width: 22 })) }).toFile(
      `${filePrefix()}-people-template.xlsx`,
    );
  }

  // ---- choose a file -----------------------------------------------------------

  async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // choosing the same file again still fires
    if (!file) return;
    this.fileError.set(null);
    this.report.set(null);
    this.fileName.set(file.name);
    try {
      const table = await this.readTable(file);
      this.sheet.set(rowsFromTable(table));
    } catch (err) {
      this.sheet.set(null);
      this.fileError.set(
        err instanceof SheetError ? err.message : 'Could not read this file. Save it as CSV or Excel (.xlsx) and try again.',
      );
      return;
    }
    await this.check();
  }

  private async readTable(file: File): Promise<unknown[][]> {
    const name = file.name.toLowerCase();
    if (name.endsWith('.csv')) return parseCsv(await file.text());
    if (name.endsWith('.xlsx')) {
      const { readSheet } = await import('read-excel-file/browser');
      return (await readSheet(file)) as unknown[][];
    }
    throw new SheetError('Choose a CSV (.csv) or Excel (.xlsx) file. For an older .xls file, save it as .xlsx first.');
  }

  // ---- check (dry run) and import ---------------------------------------------

  async check(): Promise<void> {
    const sheet = this.sheet();
    if (!sheet) return;
    this.step.set('checking');
    try {
      this.report.set(await this.api.importUsers(sheet.rows, this.mustChange(), true));
      this.step.set('preview');
    } catch (err) {
      this.fileError.set(apiError(err).message ?? 'Could not check the sheet. Try again.');
      this.step.set('choose');
    }
  }

  toggleMustChange(): void {
    this.mustChange.set(!this.mustChange());
  }

  async runImport(): Promise<void> {
    const sheet = this.sheet();
    if (!sheet || this.toAdd() === 0) return;
    this.step.set('importing');
    try {
      const report = await this.api.importUsers(sheet.rows, this.mustChange(), false);
      this.report.set(report);
      this.step.set('done');
      void this.auth.loadWorkspaceStatus(); // usage changed (banner, BP-1.8)
      const added = report.counts.added_with_password + report.counts.invite_sent + report.counts.existing_login_invited;
      this.toast.add({ severity: 'success', summary: `${added} ${added === 1 ? 'person' : 'people'} added`, life: 4000 });
    } catch (err) {
      this.toast.add({
        severity: 'error',
        summary: 'Import failed',
        detail: apiError(err).message ?? 'Nothing was changed. Try again.',
        life: 5000,
      });
      this.step.set('preview');
    }
  }

  downloadErrorRows(): void {
    const sheet = this.sheet();
    const report = this.report();
    if (!sheet || !report) return;
    const errors = new Map(report.rows.filter((r) => r.result === 'error').map((r) => [r.index, r.message ?? 'Error']));
    downloadText(`${filePrefix()}-people-to-fix.csv`, toCsv(errorRowsTable(sheet.rows, errors)));
  }

  startOver(): void {
    this.sheet.set(null);
    this.report.set(null);
    this.fileName.set(null);
    this.fileError.set(null);
    this.step.set('choose');
  }

  goToUsers(): void {
    void this.router.navigate(['/users']);
  }

  // ---- display helpers ----------------------------------------------------------

  sheetRow(r: ImportRowReport): number {
    return this.sheet()?.sheetRows[r.index] ?? r.index + 2;
  }

  sourceRow(r: ImportRowReport): ImportUserRow {
    return this.sheet()?.rows[r.index] ?? {};
  }

  resultLabel(r: ImportRowReport): string {
    const label = RESULT_LABEL[r.result];
    return this.step() === 'done' ? label.done : label.preview;
  }

  resultTone(r: ImportRowReport): string {
    return RESULT_LABEL[r.result].tone;
  }

  roleText(r: ImportRowReport): string {
    return (r.roles ?? ['learner']).map(roleLabel).join(', ');
  }
}
