// SW54: Designation is a dropdown of the company's list on "Edit user" and "Invite user". API services are mocked.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService } from '../../core/auth/auth.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { UserDesignationsApiService } from '../../core/api/user-designations.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { environment } from '../../../environments/environment';
import { UserEditComponent } from './user-edit.component';
import { UserInviteComponent } from './user-invite.component';

describe('SW54 designation from a dropdown', () => {
  const NAMES = ['Nirdeshak', 'BSC Sanchalak'];
  const USER = {
    id: 'u1', name: 'Asha Example', email: 'asha@example.com', status: 'active', roles: ['learner'], department: null, designation: 'BSC Sanchalak' as string | null,
    employeeId: '70001', mobile: null, gender: 'female', manager: null, lastLoginAt: null, lastLoginCountry: null, invitedBy: null, joiningDate: null,
  };
  const api = { listAll: vi.fn(), create: vi.fn(), get: vi.fn(), update: vi.fn() };
  const list = vi.fn();
  const held = vi.fn();
  const items = (...places: string[]) => places.map((name, i) => ({
    place: { id: i + 1, type: 'mandal', kind: 'BSC Mandal', name, nameG: null, wing: 'female', path: [] }, designation: { id: 9, name: 'BSC Sanchalak', dgName: 'x' },
  }));

  const settle = async (f: ComponentFixture<unknown>) => {
    for (let i = 0; i < 4; i++) { f.detectChanges(); await f.whenStable(); await new Promise((r) => setTimeout(r, 15)); }
    f.detectChanges();
  };
  const open = async <T>(type: new () => T): Promise<ComponentFixture<T>> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'u1' }), queryParamMap: convertToParamMap({}) } } },
        { provide: UsersApiService, useValue: api },
        { provide: DepartmentsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [] }) } },
        { provide: DesignationsApiService, useValue: { list } },
        { provide: UserDesignationsApiService, useValue: { get: held } },
        { provide: MessageService, useValue: { add: vi.fn() } },
        ConfirmationService,
        { provide: AuthService, useValue: { workspace: () => null, currentUser: () => ({ roles: ['tenant_admin'] }), loadWorkspaceStatus: vi.fn().mockResolvedValue(undefined) } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const f = TestBed.createComponent(type);
    await settle(f);
    return f;
  };
  const box = (f: ComponentFixture<unknown>) => (f.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid="designation"]')!;
  const off = (f: ComponentFixture<unknown>) => box(f).querySelector('.p-disabled') !== null || box(f).classList.contains('p-disabled');
  const pick = async (f: ComponentFixture<unknown>, text: string) => {
    box(f).click();
    await settle(f);
    const options = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
    const names = options.map((o) => o.textContent?.trim());
    options.find((o) => o.textContent?.trim() === text)!.click();
    await settle(f);
    return names;
  };

  beforeEach(() => {
    Element.prototype.scrollIntoView ??= () => undefined;
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }));
    vi.clearAllMocks();
    environment.placeDesignations = true;
    api.listAll.mockResolvedValue([]);
    api.create.mockResolvedValue({ existingAccount: false, passwordSet: false });
    api.get.mockResolvedValue(USER);
    api.update.mockResolvedValue(USER);
    list.mockResolvedValue({ items: NAMES.map((name, id) => ({ id, name, dg_name: name, g_shortcode: null, hierarchy: id })) });
    held.mockResolvedValue({ user: {}, designation: 'BSC Sanchalak', items: items('Alpha') });
  });
  afterEach(() => { environment.placeDesignations = false; vi.unstubAllGlobals(); });

  it('DSS-F01 SW54: a person with one designation: the list opens, says for which place, and the choice is saved', async () => {
    const f = await open(UserEditComponent);
    expect(box(f).textContent).toContain('BSC Sanchalak');
    expect(off(f)).toBe(false);
    expect((f.nativeElement as HTMLElement).textContent).toContain('in Alpha');
    expect(box(f).querySelector('[data-pc-section="clearicon"], .p-select-clear-icon')).toBeNull();
    expect(await pick(f, 'Nirdeshak')).toEqual(NAMES);
    await f.componentInstance.save();
    expect(api.update).toHaveBeenCalledWith('u1', expect.objectContaining({ designation: 'Nirdeshak' }));
  });

  it('DSS-F02 SW54: a person with several designations: the list is off and the help points to the tab', async () => {
    held.mockResolvedValue({ user: {}, designation: 'BSC Sanchalak', items: items('Alpha', 'Beta') });
    const f = await open(UserEditComponent);
    expect(off(f)).toBe(true);
    expect((f.nativeElement as HTMLElement).textContent).toContain('This person has 2 designations');
  });

  it('DSS-F03 SW54: an old text that is not in the list stays, and a list that cannot be loaded does not empty the field', async () => {
    api.get.mockResolvedValue({ ...USER, designation: 'Old title' });
    held.mockResolvedValue({ user: {}, designation: 'Old title', items: [] });
    list.mockRejectedValue(new Error('no'));
    const f = await open(UserEditComponent);
    expect(box(f).textContent).toContain('Old title');
    await f.componentInstance.save();
    expect(api.update).toHaveBeenCalledWith('u1', expect.objectContaining({ designation: 'Old title' }));
  });

  it('DSS-F04 SW54: "Invite user" has the same list and sends the choice', async () => {
    const f = await open(UserInviteComponent);
    expect(await pick(f, 'Nirdeshak')).toEqual(NAMES);
    f.componentInstance.fullName.set('Asha Example');
    f.componentInstance.email.set('asha@example.com');
    f.componentInstance.gender.set('female');
    await f.componentInstance.submit();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ designation: 'Nirdeshak' }));
  });

  it('DSS-F05 SW54: without the setting both forms keep the text field', async () => {
    environment.placeDesignations = false;
    const f = await open(UserEditComponent);
    expect(box(f)).toBeNull();
    expect((f.nativeElement as HTMLElement).querySelector('#ue-designation-optional')).not.toBeNull();
    expect(list).not.toHaveBeenCalled();
  });
});
