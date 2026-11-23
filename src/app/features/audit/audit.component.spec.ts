// Audit log page (OP71): tabs by role, no IP, person chip, states. API, auth and router mocked.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { AuditApiService, AuditLogPage, SignInPage } from '../../core/api/audit.api.service';
import { AuthService } from '../../core/auth/auth.service';
import { AuditComponent } from './audit.component';

const pg = { page: 1, page_size: 50, total: 1, total_pages: 1 };
const change = {
  id: 'c1', action: 'enrolment.cancelled', category: 'enrolment', entity_type: 'enrolment', entity_id: 'e1', entity_label: 'Meera Patel',
  course_id: 'k1', course_title: 'Safety Basics', before_value: { status: 'active' }, after_value: { status: 'cancelled' },
  details: { reason: 'Left the team' }, created_at: '2026-11-23T10:28:12Z', user_id: 'u1', actor_role: 'tenant_admin',
  actor: 'Asha Admin', actor_email: 'asha@acme.in', device: 'Chrome on Windows',
};
const signIn = {
  id: 's1', occurred_at: '2026-11-23T03:44:03Z', user_id: 'u2', person: 'Meera Patel', email_masked: 'me•••@acme.in',
  event: 'sign_in', result: 'failed' as const, reason: 'wrong_password', method: 'password', source: 'workspace' as const,
  attempt_no: 5, details: null, device: 'Safari on iPhone / iPad', locked_after: true,
};
const changesPage = (over: Partial<AuditLogPage> = {}): AuditLogPage => ({ data: [change], pagination: pg, scope_empty: false, ...over });
const signInsPage = (over: Partial<SignInPage> = {}): SignInPage => ({ data: [signIn], pagination: pg, scope_empty: false, ...over });

function setup(roles: { admin?: boolean; instructor?: boolean; manager?: boolean }, tab: string | null = null) {
  const list = vi.fn().mockResolvedValue(changesPage());
  const signIns = vi.fn().mockResolvedValue(signInsPage());
  const navigate = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    imports: [AuditComponent],
    providers: [
      { provide: AuditApiService, useValue: { list, signIns } },
      { provide: AuthService, useValue: { isAdminRole: !!roles.admin, isInstructorRole: !!roles.instructor, isManagerRole: !!roles.manager } },
      { provide: Router, useValue: { navigate } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(tab ? { tab } : {}) } } },
    ],
  });
  const fixture = TestBed.createComponent(AuditComponent);
  return { fixture, c: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, list, signIns, navigate };
}

async function settle(fixture: { whenStable: () => Promise<unknown>; detectChanges: () => void }) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`);

describe('AuditComponent (OP71)', () => {
  afterEach(() => vi.useRealTimers());

  it('AU-P01 an admin gets both tabs, Changes first, with role, area, action words and course → item', async () => {
    const { fixture, el, list } = setup({ admin: true });
    await settle(fixture);
    expect(q(el, 'audit-tab-changes')).not.toBeNull();
    expect(q(el, 'audit-tab-sign-ins')).not.toBeNull();
    expect(list).toHaveBeenCalledTimes(1);
    const text = el.querySelector('tbody tr')!.textContent!;
    for (const word of ['Asha Admin', 'asha@acme.in', 'Admin', 'Enrolments', 'Enrolment cancelled', 'Safety Basics → Meera Patel']) expect(text).toContain(word);
  });

  it('AU-P02 the details panel shows before/after, reason, device and never an IP or browser string', async () => {
    const { fixture, el } = setup({ admin: true });
    await settle(fixture);
    (q(el, 'audit-open') as HTMLButtonElement).click();
    fixture.detectChanges();
    const panel = q(el, 'audit-panel')!.textContent!;
    expect(panel).toContain('Left the team');
    expect(panel).toContain('Chrome on Windows');
    expect(panel).not.toMatch(/IP address|Browser|Mozilla/);
  });

  it('AU-P03 an instructor gets Changes only, no tab bar, course areas only', async () => {
    const { fixture, el, c, signIns } = setup({ instructor: true }, 'sign-ins');
    await settle(fixture);
    expect(c.tab()).toBe('changes');
    expect(q(el, 'audit-tab-sign-ins')).toBeNull();
    expect(signIns).not.toHaveBeenCalled();
    expect(q(el, 'audit-sub')!.textContent).toContain('courses you own or co-teach');
    expect(c.areas.map((a) => a.value)).not.toContain('user');
  });

  it('AU-P04 a manager gets Sign-in activity only; nobody reporting shows its own message', async () => {
    const { fixture, el, c, list, signIns } = setup({ manager: true });
    signIns.mockResolvedValue(signInsPage({ data: [], pagination: { ...pg, total: 0, total_pages: 0 }, scope_empty: true }));
    await settle(fixture);
    expect(c.tab()).toBe('sign-ins');
    expect(list).not.toHaveBeenCalled();
    expect(q(el, 'audit-tab-changes')).toBeNull();
    expect(q(el, 'audit-no-team')).not.toBeNull();
  });

  it('AU-P05 instructor + manager get both tabs; the sign-in tab opens from the link', async () => {
    const { fixture, el, c } = setup({ instructor: true, manager: true }, 'sign-ins');
    await settle(fixture);
    expect(q(el, 'audit-tab-changes')).not.toBeNull();
    expect(c.tab()).toBe('sign-ins');
  });

  it('AU-P06 sign-in rows: result, event words, how, device; the panel says the lock came next', async () => {
    const { fixture, el, c } = setup({ admin: true }, 'sign-ins');
    await settle(fixture);
    expect(c.tab()).toBe('sign-ins');
    expect(q(el, 'audit-result-badge')!.textContent).toContain('Failed');
    expect(q(el, 'audit-event')!.textContent).toContain('Sign-in failed: wrong password (5th try)');
    (q(el, 'audit-open') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(q(el, 'audit-panel')!.textContent).toContain('Sign-in was locked after this try');
  });

  it('AU-P07 a click on a name adds the person chip and filters by user_id; × removes it', async () => {
    const { fixture, el, list } = setup({ admin: true });
    await settle(fixture);
    (q(el, 'audit-who') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'audit-person')!.textContent).toContain('Asha Admin');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ user_id: 'u1', page: 1 }));
    (el.querySelector('[data-testid="audit-person"] button') as HTMLButtonElement).click();
    await settle(fixture);
    expect(q(el, 'audit-person')).toBeNull();
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ user_id: undefined }));
  });

  it('AU-P08 switching tab starts clean and keeps the tab in the address', async () => {
    const { fixture, c, navigate, signIns } = setup({ admin: true });
    await settle(fixture);
    c.q.set('asha');
    c.switchTab('sign-ins');
    await settle(fixture);
    expect(c.q()).toBe('');
    expect(signIns).toHaveBeenCalledWith(expect.objectContaining({ q: '' }));
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { tab: 'sign-ins' } }));
  });

  it('AU-P09 wrong dates send no request and say why', async () => {
    const { fixture, el, c, list } = setup({ admin: true });
    await settle(fixture);
    c.from.set('2026-11-23');
    c.to.set('2026-11-20');
    c.applyFilters();
    fixture.detectChanges();
    expect(list).toHaveBeenCalledTimes(1);
    expect(q(el, 'audit-range')).not.toBeNull();
  });

  it('AU-P10 could not load shows Try again; empty and no-match have their own words', async () => {
    const { fixture, el, c, list } = setup({ admin: true });
    list.mockRejectedValueOnce(new Error('down'));
    await settle(fixture);
    expect(q(el, 'audit-error')!.textContent).toContain('could not load the audit log');
    list.mockResolvedValue(changesPage({ data: [], pagination: { ...pg, total: 0 } }));
    await c.load();
    fixture.detectChanges();
    expect(q(el, 'audit-empty')).not.toBeNull();
    c.category.set('quiz');
    await c.load();
    fixture.detectChanges();
    expect(q(el, 'audit-no-match')).not.toBeNull();
  });

  it('AU-P11 a newer answer wins: a slow older one is dropped', async () => {
    const { fixture, c, list } = setup({ admin: true });
    await settle(fixture);
    let releaseOld!: (v: AuditLogPage) => void;
    list.mockImplementationOnce(() => new Promise((r) => (releaseOld = r)));
    list.mockResolvedValueOnce(changesPage({ data: [{ ...change, id: 'new' }] }));
    const old = c.load();
    await c.load();
    releaseOld(changesPage({ data: [{ ...change, id: 'old' }] }));
    await old;
    expect(c.changes()!.data[0].id).toBe('new');
  });

  it('AU-P12 "Still loading…" after 10 seconds', async () => {
    vi.useFakeTimers();
    const { c, list } = setup({ admin: true });
    list.mockImplementation(() => new Promise(() => undefined));
    void c.load();
    vi.advanceTimersByTime(9_999);
    expect(c.slow()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(c.slow()).toBe(true);
  });

  it('AU-P13 the help panel opens from the button and closes with ✕, Esc or a click outside', async () => {
    const { fixture, el, c } = setup({ admin: true });
    await settle(fixture);
    const open = () => {
      (q(el, 'audit-help') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(q(el, 'audit-help-panel')!.textContent).toContain('not shown here');
    };
    open();
    (el.querySelector('.help-close') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(q(el, 'audit-help-panel')).toBeNull();
    open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(c.helpOpen()).toBe(false);
    open();
    (q(el, 'audit-help-backdrop') as HTMLElement).click();
    fixture.detectChanges();
    expect(q(el, 'audit-help-panel')).toBeNull();
  });
});
