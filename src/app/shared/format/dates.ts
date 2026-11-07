// src/app/shared/format/dates.ts
/**
 * LF44: one date style in the whole app, whatever the browser's language is set to.
 * Without a fixed format a US-English browser shows 5 Oct as "10/5/2026", which reads as
 * 10 May in India. Use these instead of toLocaleDateString() / toLocaleString() with no locale.
 *
 *   formatDate      "5 Oct 2026"
 *   formatDateTime  "5 Oct 2026, 3:04 PM"
 *
 * Times are shown in the browser's own time zone, as before.
 */
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

type DateInput = string | number | Date | null | undefined;

function toDate(v: DateInput): Date | null {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(v: DateInput, fallback = ''): string {
  const d = toDate(v);
  return d ? DATE.format(d) : fallback;
}

export function formatDateTime(v: DateInput, fallback = ''): string {
  const d = toDate(v);
  return d ? `${DATE.format(d)}, ${TIME.format(d)}` : fallback;
}
