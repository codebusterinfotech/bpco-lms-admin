// SW45: the gender of a person on "Invite user" and on "Edit user". API services are mocked.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService } from '../../core/auth/auth.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { UserEditComponent } from './user-edit.component';
import { UserInviteComponent } from './user-invite.component';

describe('SW45 gender of a person', () => {
  const api = { listAll: vi.fn(), create: vi.fn(), get: vi.fn(), update: vi.fn() };
  const USER = {
    id: 'u1', name: 'Asha Example', email: 'asha@example.com', status: 'active', roles: ['learner'], department: null, designation: null,
    employeeId: '70001', mobile: null, gender: 'female', manager: null, lastLoginAt: null, lastLoginCountry: null, invitedBy: null, joiningDate: null,
  };

  const open = async <T>(type: new () => T): Promise<ComponentFixture<T>> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'u1' }) } } },
        { provide: UsersApiService, useValue: api },
        { provide: DepartmentsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [] }) } },
        { provide: MessageService, useValue: { add: vi.fn() } },
        ConfirmationService,
        { provide: AuthService, useValue: { workspace: () => null, loadWorkspaceStatus: vi.fn().mockResolvedValue(undefined) } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(type);
    await settle(fixture);
    return fixture;
  };
  /** The form fills after the loads, and the list opens after a drawn frame: a few rounds. */
  const settle = async (fixture: ComponentFixture<unknown>) => {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((r) => setTimeout(r, 20));
    }
    fixture.detectChanges();
  };
  const field = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid="gender"]')!;
  /** Opens the list and picks the choice with this text (null = only gives the choices). */
  const pick = async (fixture: ComponentFixture<unknown>, text: string | null) => {
    field(fixture).click();
    await settle(fixture);
    const options = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
    const names = options.map((o) => o.textContent?.trim());
    if (text) options.find((o) => o.textContent?.trim() === text)!.click();
    await settle(fixture);
    return names;
  };

  beforeEach(() => {
    // jsdom has neither of these; the PrimeNG list uses them when it opens.
    Element.prototype.scrollIntoView ??= () => undefined;
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }));
    Object.values(api).forEach((f) => f.mockReset());
    api.listAll.mockResolvedValue([]);
    api.create.mockResolvedValue({ existingAccount: false, passwordSet: false });
    api.get.mockResolvedValue(USER);
    api.update.mockResolvedValue(USER);
  });

  afterEach(() => vi.unstubAllGlobals());

  const saveButton = (fixture: ComponentFixture<unknown>) => (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button[type="submit"].btn-primary')!;

  it('USG-F01 SW45: "Invite user" has Gender with Male and Female, and sends the choice', async () => {
    const fixture = await open(UserInviteComponent);
    expect(await pick(fixture, 'Female')).toEqual(['Male', 'Female']);
    fixture.componentInstance.fullName.set('Asha Example');
    fixture.componentInstance.email.set('asha@example.com');
    await fixture.componentInstance.submit();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ gender: 'female' }));
  });

  it('USG-F02 SW49: "Invite user" needs a gender: marked with a star, and nothing is sent without it', async () => {
    const fixture = await open(UserInviteComponent);
    const label = (fixture.nativeElement as HTMLElement).querySelector('#ui-gender-label')!;
    expect(label.textContent).toContain('*');
    expect(label.textContent).not.toContain('optional');
    fixture.componentInstance.fullName.set('Asha Example');
    fixture.componentInstance.email.set('asha@example.com');
    await settle(fixture);
    expect(saveButton(fixture).disabled).toBe(true);
    await fixture.componentInstance.submit();
    expect(api.create).not.toHaveBeenCalled();
    await pick(fixture, 'Male');
    expect(saveButton(fixture).disabled).toBe(false);
  });

  it('USG-F03 SW45: "Edit user" shows the stored gender and saves a change', async () => {
    const fixture = await open(UserEditComponent);
    expect(field(fixture).textContent).toContain('Female');
    await pick(fixture, 'Male');
    await fixture.componentInstance.save();
    expect(api.update).toHaveBeenLastCalledWith('u1', expect.objectContaining({ gender: 'male' }));
  });

  it('USG-F04 SW49: "Edit user" needs a gender: a person without one is saved only after a choice, and it cannot be emptied', async () => {
    api.get.mockResolvedValue({ ...USER, gender: null });
    const fixture = await open(UserEditComponent);
    expect((fixture.nativeElement as HTMLElement).querySelector('#ue-gender-label')!.textContent).toContain('*');
    expect(saveButton(fixture).disabled).toBe(true);
    await fixture.componentInstance.save();
    expect(api.update).not.toHaveBeenCalled();
    await pick(fixture, 'Female');
    expect(field(fixture).querySelector('[data-pc-section="clearicon"], .p-select-clear-icon')).toBeNull();
    expect(saveButton(fixture).disabled).toBe(false);
  });
});
