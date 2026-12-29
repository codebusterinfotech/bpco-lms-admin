// SW53: the person's number is called "Karyakar number" in this client copy. API services are mocked.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService } from '../../core/auth/auth.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { DesignationsApiService } from '../../core/api/designations.api.service';
import { UserDesignationsApiService } from '../../core/api/user-designations.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { environment } from '../../../environments/environment';
import { DesignationsComponent } from '../designations/designations.component';
import { UserEditComponent } from './user-edit.component';
import { rowsFromTable, templateColumns } from './user-import.parse';
import { UserInviteComponent } from './user-invite.component';

describe('SW53 the name of the person number', () => {
  const USER = {
    id: 'u1', name: 'Asha Example', email: 'asha@example.com', status: 'active', roles: ['learner'], department: null, designation: null,
    employeeId: '70001', mobile: null, gender: 'female', manager: null, lastLoginAt: null, lastLoginCountry: null, invitedBy: null, joiningDate: null,
  };
  const api = { listAll: vi.fn(), create: vi.fn(), get: vi.fn(), update: vi.fn() };

  const open = async <T>(type: new () => T): Promise<ComponentFixture<T>> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'u1' }), queryParamMap: convertToParamMap({}) } } },
        { provide: UsersApiService, useValue: api },
        { provide: DepartmentsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [] }) } },
        { provide: DesignationsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [] }) } },
        { provide: UserDesignationsApiService, useValue: { overview: vi.fn().mockResolvedValue({
          items: [{ user: { id: 'u1', name: 'Asha Example', employeeId: null, gender: 'female' }, designation: null, items: [] }], totalItems: 1, page: 1, pageSize: 20,
        }) } },
        { provide: MessageService, useValue: { add: vi.fn() } },
        ConfirmationService,
        { provide: AuthService, useValue: { workspace: () => null, currentUser: () => ({ roles: ['tenant_admin'] }), loadWorkspaceStatus: vi.fn().mockResolvedValue(undefined) } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(type);
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r, 10));
    }
    fixture.detectChanges();
    return fixture;
  };
  /** All words of the screen, with the hints inside the boxes. */
  const words = (f: ComponentFixture<unknown>) => {
    const el = f.nativeElement as HTMLElement;
    return [el.textContent, ...Array.from(el.querySelectorAll('input')).map((i) => i.placeholder)].join(' ');
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.listAll.mockResolvedValue([]);
    api.get.mockResolvedValue(USER);
    api.update.mockResolvedValue(USER);
  });
  afterEach(() => { environment.personNumberLabel = null; });

  it('PN-F01 SW53: "Edit user" says Karyakar number, never Employee ID, and still saves the value', async () => {
    environment.personNumberLabel = 'Karyakar number';
    const f = await open(UserEditComponent);
    expect(words(f)).toContain('Karyakar number');
    expect(words(f)).toContain('signs in from');
    expect(words(f)).not.toMatch(/employee id/i);
    await f.componentInstance.save();
    expect(api.update).toHaveBeenCalledWith('u1', expect.objectContaining({ employeeId: '70001' }));
  });

  it('PN-F02 SW53: "Invite user" says Karyakar number, never Employee ID', async () => {
    environment.personNumberLabel = 'Karyakar number';
    const f = await open(UserInviteComponent);
    expect(words(f)).toContain('Karyakar number');
    expect(words(f)).not.toMatch(/employee id|EMP-/i);
  });

  it('PN-F03 SW53: the Designations page says karyakar number in the search box and for a person without one', async () => {
    environment.personNumberLabel = 'Karyakar number';
    const f = await open(DesignationsComponent);
    expect(words(f)).toContain('Search name, karyakar number or place');
    expect(words(f)).toContain('No karyakar number');
    expect(words(f)).not.toMatch(/employee id/i);
  });

  it('PN-F04 SW53: the import sheet has the column "karyakar number", and a sheet with the old name still works', () => {
    environment.personNumberLabel = 'Karyakar number';
    expect(templateColumns()).toContain('karyakar number');
    expect(templateColumns()).not.toContain('employee id');
    for (const column of ['karyakar number', 'employee id']) {
      expect(rowsFromTable([['name', 'email', column], ['Asha', 'a@example.com', '70001']]).rows[0].employeeId).toBe('70001');
    }
  });

  it('PN-F05 SW53: without the setting the screens say Employee ID as before', async () => {
    const f = await open(UserEditComponent);
    expect(words(f)).toContain('Employee ID');
    expect(words(f)).not.toContain('signs in from');
    expect(templateColumns()).toContain('employee id');
  });
});
