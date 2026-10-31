import { auditDetail, readable } from './audit-view';

const row = (before_value: unknown, after_value: unknown, details: Record<string, unknown> | null = null) => ({ before_value, after_value, details });

describe('audit view', () => {
  it('turns codes into words', () => {
    expect(readable('user.password_set_by_admin')).toBe('User password set by admin');
    expect(readable('maxUsers')).toBe('Max users');
  });

  it('before and after objects: only the fields that changed', () => {
    const d = auditDetail(row({ name: 'Old', code: 'S' }, { name: 'New', code: 'S' }));
    expect(d.changes).toEqual([{ field: 'Name', before: 'Old', after: 'New' }]);
    expect(d.hasBefore).toBe(true);
  });

  it('only an "after": new values, no "Before" column', () => {
    const d = auditDetail(row(null, { name: 'Sales', active: true }));
    expect(d.changes).toEqual([{ field: 'Name', after: 'Sales' }, { field: 'Active', after: 'Yes' }]);
    expect(d.hasBefore).toBe(false);
  });

  it('details become rows, and the reason stands apart', () => {
    const d = auditDetail(row(null, null, { reason: 'Name was wrong', learner: 'Asha' }));
    expect(d.reason).toBe('Name was wrong');
    expect(d.changes).toEqual([{ field: 'Learner', after: 'Asha' }]);
  });

  it('a removed value shows as (empty)', () => {
    expect(auditDetail(row({ note: 'x' }, { note: null })).changes[0]).toEqual({ field: 'Note', before: 'x', after: '(empty)' });
  });

  it('very long text is cut', () => {
    expect(auditDetail(row(null, { body: 'x'.repeat(5000) })).changes[0].after.length).toBe(301);
  });

  it('nothing saved: nothing to show, no crash', () => {
    expect(auditDetail(row(null, null))).toEqual({ reason: null, changes: [], hasBefore: false });
  });
});
