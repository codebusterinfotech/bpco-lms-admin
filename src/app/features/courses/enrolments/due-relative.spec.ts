// OP208 (batch 8; wording agreed with the user 2026-12-06): the Enrolments row's line under the due
// date. A cancelled or expired enrolment shows "Access ended" (no countdown, not red); a completed
// one keeps "Met on <date>"; active rows are unchanged.
import { dueRelative } from './due-relative';

const NOW = new Date('2026-12-06T10:00:00.000Z').getTime();
const inDays = (d: number) => new Date(NOW + d * 86_400_000).toISOString();
const row = (status: string, dueInDays: number | null, completed_at: string | null = null) =>
  ({ status, due_date: dueInDays == null ? null : inDays(dueInDays), completed_at }) as Parameters<typeof dueRelative>[0];

describe('Enrolments row due line (OP208)', () => {
  it('DR-01 a cancelled row: "Access ended", no countdown, not red', () => {
    expect(dueRelative(row('cancelled', 10), NOW)).toEqual({ text: 'Access ended', cls: '' });
    expect(dueRelative(row('cancelled', -3), NOW)).toEqual({ text: 'Access ended', cls: '' });
  });

  it('DR-02 an expired row: the same', () => {
    expect(dueRelative(row('expired', 10), NOW)).toEqual({ text: 'Access ended', cls: '' });
    expect(dueRelative(row('expired', -3), NOW)).toEqual({ text: 'Access ended', cls: '' });
  });

  it('DR-03 a completed row still says "Met on <date>"', () => {
    const r = dueRelative(row('completed', 5, '2026-12-04T09:00:00.000Z'), NOW);
    expect(r).toEqual({ text: 'Met on 4 Dec 2026', cls: '' });
  });

  it('DR-04 active rows are unchanged: overdue, due today, soon, later, none', () => {
    expect(dueRelative(row('active', -1), NOW)).toEqual({ text: '1 day overdue', cls: 'due-rel--overdue' });
    expect(dueRelative(row('active', -3), NOW)).toEqual({ text: '3 days overdue', cls: 'due-rel--overdue' });
    expect(dueRelative(row('active', 0), NOW)).toEqual({ text: 'due today', cls: 'due-rel--soon' });
    expect(dueRelative(row('active', 1), NOW)).toEqual({ text: 'in 1 day', cls: 'due-rel--soon' });
    expect(dueRelative(row('active', 10), NOW)).toEqual({ text: 'in 10 days', cls: 'due-rel--soon' });
    expect(dueRelative(row('active', 30), NOW)).toEqual({ text: 'in 30 days', cls: '' });
    expect(dueRelative(row('active', null), NOW)).toEqual({ text: '', cls: '' });
  });
});
