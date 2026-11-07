// LF44: one date style everywhere, whatever the browser's language: "5 Oct 2026", "5 Oct 2026, 3:04 PM".
import { formatDate, formatDateTime } from './dates';

describe('LF44 date format', () => {
  // Built from local parts, so the test does not depend on the machine's time zone.
  const d = new Date(2026, 9, 5, 15, 4);

  it('formatDate gives day, short month, year', () => {
    expect(formatDate(d)).toBe('5 Oct 2026');
    expect(formatDate(d.toISOString())).toBe('5 Oct 2026');
  });

  it('formatDateTime adds a 12-hour time', () => {
    expect(formatDateTime(d)).toBe('5 Oct 2026, 3:04 PM');
  });

  it('empty or bad values give the fallback', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined, '—')).toBe('—');
    expect(formatDateTime('not a date', 'Never')).toBe('Never');
  });
});
