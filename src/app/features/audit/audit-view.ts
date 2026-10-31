// src/app/features/audit/audit-view.ts: turns a saved audit row into words for the page.
import type { AuditLogRow } from '../../core/api/audit.api.service';

export interface AuditChange {
  field: string;
  /** Undefined when this field has no old value saved. */
  before?: string;
  after: string;
}

export interface AuditDetail {
  reason: string | null;
  changes: AuditChange[];
  /** At least one change has an old value, so the "Before" column is worth showing. */
  hasBefore: boolean;
}

const MAX_LENGTH = 300;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Words from a code: "user.password_set_by_admin" → "User password set by admin", maxUsers → "Max users". */
export function readable(code: string): string {
  const words = code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[._-]/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '(empty)';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}

/** Only the fields that really changed. A value saved on one side only still shows. */
function diff(before: unknown, after: unknown): AuditChange[] {
  if (!isObject(before) || !isObject(after)) {
    if (isObject(after) && (before === null || before === undefined)) {
      return Object.entries(after).map(([k, v]) => ({ field: readable(k), after: show(v) }));
    }
    if (before === null && after === null) return [];
    return [{ field: 'Value', before: show(before), after: show(after) }];
  }
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ field: readable(k), before: show(before[k]), after: show(after[k]) }));
}

export function auditDetail(row: Pick<AuditLogRow, 'before_value' | 'after_value' | 'details'>): AuditDetail {
  const { reason, ...facts } = row.details ?? {};
  const changes: AuditChange[] = [
    ...diff(row.before_value ?? null, row.after_value ?? null),
    ...Object.entries(facts).map(([k, v]) => ({ field: readable(k), after: show(v) })),
  ];
  return {
    reason: typeof reason === 'string' && reason ? reason : null,
    changes,
    hasBefore: changes.some((c) => c.before !== undefined),
  };
}
