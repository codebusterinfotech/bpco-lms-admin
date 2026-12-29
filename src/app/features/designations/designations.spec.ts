// SW48: designations by place, on the person's page and in the overview. API services are mocked.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { PlaceDto, UserDesignation, UserDesignationsApiService, UserDesignationsDto } from '../../core/api/user-designations.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { AuthService } from '../../core/auth/auth.service';
import { placeDesignations } from '../../core/tenant/place-designations';
import { environment } from '../../../environments/environment';
import { UserEditComponent } from '../users/user-edit.component';
import { DesignationsComponent } from './designations.component';
import { UserDesignationsComponent } from './user-designations.component';

const place = (id: number, name: string): PlaceDto => ({ id, type: 'mandal', kind: 'BSC Mandal', name, nameG: null, wing: 'male', path: ['Test Xetra', 'Test Zone'] });
const ALPHA = place(50, 'Alpha'), BETA = place(51, 'Beta');
const SANCHALAK = { id: 9, name: 'BSC Sanchalak', dgName: 'x' }, NIRDESHAK = { id: 6, name: 'Nirdeshak', dgName: 'y' };
const dto = (...items: UserDesignation[]): UserDesignationsDto => ({ user: { id: 'u1', name: 'Asha Example', employeeId: '70001', gender: 'male' }, designation: items[0]?.designation.name ?? null, items });

describe('SW48 designations by place', () => {
  const api = { get: vi.fn(), assign: vi.fn(), remove: vi.fn(), places: vi.fn(), overview: vi.fn() };
  const users = { get: vi.fn(), listAll: vi.fn(), update: vi.fn(), userEnrolments: vi.fn() };
  const toast = { add: vi.fn() };
  let asked: Confirmation | null = null;

  const settle = async (f: ComponentFixture<unknown>) => {
    for (let i = 0; i < 4; i++) { f.detectChanges(); await f.whenStable(); await new Promise((r) => setTimeout(r)); }
    f.detectChanges();
  };
  const open = async <T>(type: new () => T, o: { tab?: string; roles?: string[]; userId?: string } = {}) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ConfirmationService,
        { provide: UserDesignationsApiService, useValue: api },
        { provide: UsersApiService, useValue: users },
        { provide: DepartmentsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [] }) } },
        { provide: DesignationsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [NIRDESHAK, SANCHALAK].map((d) => ({ ...d, dg_name: d.dgName })) }) } },
        { provide: MessageService, useValue: toast },
        { provide: AuthService, useValue: { currentUser: () => ({ roles: o.roles ?? ['tenant_admin'] }) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'u1' }), queryParamMap: convertToParamMap(o.tab ? { tab: o.tab } : {}) } } },
      ],
    });
    vi.spyOn(TestBed.inject(ConfirmationService), 'confirm').mockImplementation(function (this: ConfirmationService, c) { asked = c; return this; });
    const fixture = TestBed.createComponent(type);
    if (o.userId) fixture.componentRef.setInput('userId', o.userId);
    await settle(fixture);
    return { fixture, c: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  };
  const all = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));

  beforeEach(() => {
    vi.clearAllMocks();
    asked = null;
    api.get.mockResolvedValue(dto({ place: ALPHA, designation: SANCHALAK }));
    api.places.mockResolvedValue({ items: [ALPHA, BETA], totalItems: 120 });
    users.get.mockResolvedValue({ id: 'u1', name: 'Asha Example', email: 'a@example.com', status: 'active', roles: ['learner'], department: null, designation: 'BSC Sanchalak', employeeId: '70001', mobile: null, gender: 'male', manager: null });
    users.listAll.mockResolvedValue([]);
    users.userEnrolments.mockResolvedValue({ data: [], pagination: { total: 0 } });
  });
  afterEach(() => { environment.placeDesignations = false; });

  it('UDS-F01 SW48: one designation is given in several mandals at once; the list shows them all', async () => {
    const { fixture, c, el } = await open(UserDesignationsComponent, { userId: 'u1' });
    expect(all(el, 'ud-row')).toHaveLength(1);
    expect(api.places).toHaveBeenCalledWith({ q: '', type: 'mandal', wing: 'male' });
    expect(el.textContent).toContain('Showing 2 of 120');
    const add = el.querySelector<HTMLButtonElement>('[data-testid="ud-add"]')!;
    const ticks = el.querySelectorAll<HTMLInputElement>('.place input');
    ticks[0].click(); ticks[1].click();
    await settle(fixture);
    expect(add.disabled).toBe(true); // no designation chosen yet
    c.designationId.set(6);
    await settle(fixture);
    expect(add.disabled).toBe(false);
    api.assign.mockResolvedValue(dto({ place: ALPHA, designation: NIRDESHAK }, { place: BETA, designation: NIRDESHAK }, { place: ALPHA, designation: SANCHALAK }));
    add.click();
    await settle(fixture);
    expect(api.assign).toHaveBeenCalledWith('u1', 6, [50, 51]);
    expect(all(el, 'ud-row')).toHaveLength(3);
    expect(all(el, 'ud-highest')[0].textContent).toBe('Nirdeshak');
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ summary: '2 designations added' }));
    expect(all(el, 'ud-chosen')).toHaveLength(0);
  });

  it('UDS-F02 SW48: the chosen places stay while another name is searched, and stay after a failed save', async () => {
    const { fixture, c, el } = await open(UserDesignationsComponent, { userId: 'u1' });
    c.toggle(ALPHA);
    api.places.mockResolvedValue({ items: [BETA], totalItems: 1 });
    c.onSearch('bet');
    await new Promise((r) => setTimeout(r, 350));
    await settle(fixture);
    expect(api.places).toHaveBeenLastCalledWith({ q: 'bet', type: 'mandal', wing: 'male' });
    c.toggle(BETA);
    c.designationId.set(9);
    api.assign.mockRejectedValue(new Error('no'));
    await c.add();
    await settle(fixture);
    expect(all(el, 'ud-chosen')[0].textContent).toContain('Chosen: 2');
  });

  it('UDS-F03 SW48: Remove asks first, then takes away only that one', async () => {
    const { fixture, el } = await open(UserDesignationsComponent, { userId: 'u1' });
    el.querySelector<HTMLButtonElement>('[aria-label="Remove BSC Sanchalak in Alpha"]')!.click();
    expect(api.remove).not.toHaveBeenCalled();
    expect(asked?.message).toContain('no longer be BSC Sanchalak in Alpha');
    api.remove.mockResolvedValue(dto());
    await asked!.accept!();
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith('u1', { place: ALPHA, designation: SANCHALAK });
    expect(el.textContent).toContain('No designations by place yet');
  });

  it('UDS-F04 SW48: Edit user has the tab for an admin in this build only, opens it from the link, and does not let the shown one be typed', async () => {
    environment.placeDesignations = true;
    const a = await open(UserEditComponent);
    expect(all(a.el, 'tab-designations')[0].textContent).toContain('1');
    expect(a.el.querySelector('#ue-designation-optional')).toBeNull(); // SW54: a dropdown, not typed
    TestBed.resetTestingModule();
    const b = await open(UserEditComponent, { tab: 'designations' });
    expect(all(b.el, 'ud-row')).toHaveLength(1);
    TestBed.resetTestingModule();
    expect(all((await open(UserEditComponent, { roles: ['manager'] })).el, 'tab-designations')).toHaveLength(0);
    TestBed.resetTestingModule();
    environment.placeDesignations = false;
    expect(placeDesignations()).toBe(false);
    const d = await open(UserEditComponent);
    expect(all(d.el, 'tab-designations')).toHaveLength(0);
    expect(d.el.querySelector<HTMLInputElement>('#ue-designation-optional')!.readOnly).toBe(false);
  });

  it('UDS-F05 SW48: the overview shows all designations of a person, links to the tab, and filters from page 1', async () => {
    api.overview.mockResolvedValue({ items: [{ user: dto().user, items: [{ place: ALPHA, designation: NIRDESHAK }, { place: BETA, designation: SANCHALAK }] }], page: 1, pageSize: 25, totalItems: 60 });
    const { fixture, c, el } = await open(DesignationsComponent);
    const row = all(el, 'ds-row')[0];
    expect(row.textContent).toMatch(/Nirdeshak in Alpha[\s\S]*BSC Sanchalak in Beta/);
    expect(row.querySelector('a')!.getAttribute('href')).toBe('/users/u1/edit?tab=designations');
    c.goTo(3);
    await settle(fixture);
    c.setShow('several');
    await settle(fixture);
    expect(api.overview).toHaveBeenLastCalledWith({ q: '', designationId: null, show: 'several', page: 1, pageSize: 25 });
  });
});
