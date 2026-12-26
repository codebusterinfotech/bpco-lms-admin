import { actionWord, auditDetail, deviceWord, eventWord, howWord, itemWord, ordinal, readable, resultBadge, roleBadge, signInFacts } from './audit-view';
import type { SignInRow } from '../../core/api/audit.api.service';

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

const sign = (over: Partial<SignInRow>): SignInRow => ({
  id: '1', occurred_at: '2026-11-23T09:14:03Z', user_id: 'u1', person: 'Meera Patel', email_masked: 'me•••@acme.in',
  event: 'sign_in', result: 'success', reason: null, method: 'password', source: 'workspace', attempt_no: null,
  details: null, device: 'Safari on iPhone / iPad', locked_after: false, ...over,
});

describe('OP71 audit words', () => {
  it('AUW-01 action words from one map, else the code made readable', () => {
    expect(actionWord('enrolment.assigned')).toBe('Learners enrolled');
    expect(actionWord('courses.reordered')).toBe('Course order changed');
    expect(actionWord('lesson.deleted')).toBe('Lesson deleted');
  });

  it('AUW-02 item shows the course first when the item sits inside one', () => {
    expect(itemWord({ category: 'lesson', entity_label: 'Fire exits', course_title: 'Safety Basics' })).toBe('Safety Basics → Fire exits');
    expect(itemWord({ category: 'course', entity_label: 'Safety Basics', course_title: 'Safety Basics' })).toBe('Safety Basics');
    expect(itemWord({ category: 'enrolment', entity_label: null, course_title: 'Safety Basics' })).toBe('Safety Basics');
    expect(itemWord({ category: 'user', entity_label: null, course_title: null })).toBe('—');
  });

  it('AUW-03 role badges; a row from before OP71 has none', () => {
    expect(roleBadge('tenant_admin')).toEqual({ label: 'Admin', kind: 'admin' });
    expect(roleBadge('elevityhub')).toEqual({ label: 'ElevityHub', kind: 'eh' });
    expect(roleBadge(null)).toBeNull();
  });

  it('AUW-04 sign-in event words with reason, try and page', () => {
    expect(eventWord(sign({}))).toBe('Signed in');
    expect(eventWord(sign({ result: 'failed', reason: 'wrong_password', attempt_no: 5 }))).toBe('Sign-in failed: wrong password (5th try)');
    expect(eventWord(sign({ result: 'failed', reason: 'wrong_password', attempt_no: 1, source: 'central' }))).toBe('Sign-in failed at app.elevityhub.com: wrong password (1st try)');
    expect(eventWord(sign({ result: 'failed', reason: 'no_user', user_id: null }))).toBe('Sign-in failed: no account here');
    expect(eventWord(sign({ event: 'account_locked' }))).toBe('Sign-in locked: too many wrong passwords');
    expect(eventWord(sign({ event: 'password_changed', result: 'failed', reason: 'wrong_code', method: 'code' }))).toBe('Password change failed: wrong code');
    expect(eventWord(sign({ event: 'two_factor_enabled', method: 'code' }))).toBe('Two-step verification turned on');
    expect(ordinal(11)).toBe('11th');
    expect(ordinal(22)).toBe('22nd');
  });

  it('AUW-05 result: Success and Failed for sign-ins and codes, a grey Done for the rest', () => {
    expect(resultBadge(sign({})).label).toBe('Success');
    expect(resultBadge(sign({ result: 'failed' })).label).toBe('Failed');
    expect(resultBadge(sign({ event: 'sign_out_all' }))).toEqual({ label: 'Done', kind: 'info' });
  });

  it('AUW-06 how: emailed code for a password change, code for two-step, a dash when nothing applies', () => {
    expect(howWord({ event: 'password_changed', method: 'code' })).toBe('Emailed code');
    expect(howWord({ event: 'two_factor_enabled', method: 'code' })).toBe('Code');
    expect(howWord({ event: 'sign_in', method: 'portal' })).toBe('"Open workspace" from billing');
    expect(howWord({ event: 'sign_out_all', method: null })).toBe('—');
    expect(deviceWord('a browser on an unknown device')).toBe('A browser on an unknown device');
    expect(deviceWord(null)).toBe('—');
  });

  it('AUW-07 sign-in panel: page, try, what happened next; never an IP', () => {
    const facts = signInFacts(sign({ result: 'failed', reason: 'wrong_password', attempt_no: 5, locked_after: true }), 'acme.elevityhub.com');
    expect(facts).toEqual([
      { label: 'Sign-in page', value: 'This workspace (acme.elevityhub.com)' },
      { label: 'Try', value: '5th wrong password in a row' },
      { label: 'What happened next', value: 'Sign-in was locked after this try' },
    ]);
  });

  it('AUW-08 SW17: a sign-in from the client app and the first-link activation have their own words', () => {
    expect(howWord({ event: 'sign_in', method: 'sso' })).toBe('Company app (SSO)');
    expect(actionWord('user.activated_by_sso')).toBe('Activated by the company app (SSO)');
  });
});
