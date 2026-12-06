// The line under the due date on a course's Enrolments row.
// OP208 (batch 8; wording agreed with the user 2026-12-06): a cancelled or expired enrolment never
// counts down its due date: "Access ended", not red. Completed keeps "Met on <date>".
import type { EnrolmentListItem } from '../../../core/api/enrolments.api.service';

export function fmtDueDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function dueRelative(row: Pick<EnrolmentListItem, 'status' | 'due_date' | 'completed_at'>, now = Date.now()): { text: string; cls: string } {
  if (!row.due_date) return { text: '', cls: '' };
  if (row.status === 'cancelled' || row.status === 'expired') return { text: 'Access ended', cls: '' };
  if (row.status === 'completed' && row.completed_at) return { text: `Met on ${fmtDueDate(row.completed_at)}`, cls: '' };
  const days = Math.round((new Date(row.due_date).getTime() - now) / 86_400_000);
  if (days < 0) return { text: `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`, cls: 'due-rel--overdue' };
  if (days === 0) return { text: 'due today', cls: 'due-rel--soon' };
  if (days <= 14) return { text: `in ${days} day${days === 1 ? '' : 's'}`, cls: 'due-rel--soon' };
  return { text: `in ${days} days`, cls: '' };
}
