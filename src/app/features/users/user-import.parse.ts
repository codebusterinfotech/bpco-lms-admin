// src/app/features/users/user-import.parse.ts
//
// Reading an import sheet in the browser (BP-1.3, DEC-21). The file never goes
// to the server: it is turned into rows here and only the rows are sent.
import { ImportUserRow } from '../../core/api/org.types';
import { personNumberLabel } from '../../core/tenant/person-number';

/** Template columns, in order. Only name and email are required. */
export const templateColumns = (): string[] => ['name', 'email', 'password', 'department', 'role', 'designation', personNumberLabel().toLowerCase(), 'mobile'];

/** An example row for the template. */
export const TEMPLATE_EXAMPLE = ['Aanya Sharma', 'aanya@company.com', '', 'Sales', 'learner', 'Sales Executive', 'E1023', '9876543210'];

/** Rows per file; the API enforces the same limit. */
export const IMPORT_MAX_ROWS = 500;

/** Header spellings people use → our field. Compared after lower-casing and removing spaces, _ and -. */
const HEADER_ALIASES: Record<string, keyof ImportUserRow> = {
  name: 'name',
  fullname: 'name',
  email: 'email',
  emailaddress: 'email',
  password: 'password',
  department: 'department',
  dept: 'department',
  role: 'role',
  roles: 'role',
  designation: 'designation',
  jobtitle: 'designation',
  employeeid: 'employeeId',
  empid: 'employeeId',
  karyakarnumber: 'employeeId', // SW53
  karyakarno: 'employeeId',
  mobile: 'mobile',
  mobilenumber: 'mobile',
  phone: 'mobile',
};

export interface ParsedSheet {
  rows: ImportUserRow[];
  /** Sheet row number (1 = header) of each entry in `rows`, for messages. */
  sheetRows: number[];
}

export class SheetError extends Error {}

/**
 * Minimal RFC 4180 CSV reader: quoted fields, doubled quotes, commas and line
 * breaks inside quotes, CRLF or LF, and a leading byte-order mark.
 */
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      out.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    out.push(row);
  }
  return out;
}

/** Turns a table (first row = headers) into import rows. Throws SheetError with a message for the admin. */
export function rowsFromTable(table: unknown[][]): ParsedSheet {
  const text = (v: unknown): string => {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).trim();
  };
  const headerIndex = table.findIndex((r) => r.some((c) => text(c) !== ''));
  if (headerIndex < 0) throw new SheetError('The sheet is empty.');

  const fields = table[headerIndex].map((h) => HEADER_ALIASES[text(h).toLowerCase().replace(/[\s_-]+/g, '')] ?? null);
  if (!fields.includes('name') || !fields.includes('email')) {
    throw new SheetError('The sheet needs a "name" column and an "email" column in the first row. Download the template to see the layout.');
  }

  const rows: ImportUserRow[] = [];
  const sheetRows: number[] = [];
  for (let i = headerIndex + 1; i < table.length; i++) {
    const cells = table[i];
    if (!cells.some((c) => text(c) !== '')) continue; // blank line
    const row: ImportUserRow = {};
    fields.forEach((field, col) => {
      if (!field) return;
      const value = text(cells[col]);
      if (value && !row[field]) row[field] = value;
    });
    rows.push(row);
    sheetRows.push(i + 1);
  }
  if (rows.length === 0) throw new SheetError('The sheet has headers but no people.');
  if (rows.length > IMPORT_MAX_ROWS) {
    throw new SheetError(`The sheet has ${rows.length} people. Import at most ${IMPORT_MAX_ROWS} at a time; split it into smaller sheets.`);
  }
  return { rows, sheetRows };
}

/** CSV text for a table (used for the template and the "rows with errors" download). */
export function toCsv(table: string[][]): string {
  const cell = (v: string) => (/[",\r\n]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return '﻿' + table.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Rows that failed, in template layout plus an "error" column, to fix and upload again. */
export function errorRowsTable(rows: ImportUserRow[], errors: Map<number, string>): string[][] {
  const fields: (keyof ImportUserRow)[] = ['name', 'email', 'password', 'department', 'role', 'designation', 'employeeId', 'mobile'];
  const out: string[][] = [[...templateColumns(), 'error']];
  for (const [index, message] of [...errors].sort((a, b) => a[0] - b[0])) {
    const row = rows[index] ?? {};
    out.push([...fields.map((f) => row[f] ?? ''), message]);
  }
  return out;
}

/** Saves text as a file in the browser. */
export function downloadText(fileName: string, content: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
