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

  it('USG-F01 SW45: "Invite user" has an optional Gender with Male and Female, and sends the choice', async () => {
    const fixture = await open(UserInviteComponent);
    expect((fixture.nativeElement as HTMLElement).querySelector('#ui-gender-optional-label')?.textContent).toContain('Gender');
    expect(await pick(fixture, 'Female')).toEqual(['Male', 'Female']);
    fixture.componentInstance.fullName.set('Asha Example');
    fixture.componentInstance.email.set('asha@example.com');
    await fixture.componentInstance.submit();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ gender: 'female' }));
  });

  it('USG-F02 SW45: with no choice the person is added without a gender', async () => {
    const fixture = await open(UserInviteComponent);
    fixture.componentInstance.fullName.set('Asha Example');
    fixture.componentInstance.email.set('asha@example.com');
    await fixture.componentInstance.submit();
    expect(api.create.mock.calls[0][0].gender).toBeUndefined();
  });

  it('USG-F03 SW45: "Edit user" shows the stored gender and saves a change, or none', async () => {
    const fixture = await open(UserEditComponent);
    expect(field(fixture).textContent).toContain('Female');
    await pick(fixture, 'Male');
    await fixture.componentInstance.save();
    expect(api.update).toHaveBeenLastCalledWith('u1', expect.objectContaining({ gender: 'male' }));
    fixture.componentInstance.gender.set(null);
    fixture.componentInstance.submitting.set(false);
    await fixture.componentInstance.save();
    expect(api.update).toHaveBeenLastCalledWith('u1', expect.objectContaining({ gender: null }));
  });
});
