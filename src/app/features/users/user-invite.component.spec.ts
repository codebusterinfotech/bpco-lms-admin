// Invite user form: the password field of "Set a password now" (SW16). API services, toast and
// sign-in state are mocked. The width of the field is a style rule and is checked in a browser.
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../core/auth/auth.service';
import { DepartmentsApiService } from '../../core/api/departments.api.service';
import { UsersApiService } from '../../core/api/users.api.service';
import { UserInviteComponent } from './user-invite.component';

describe('UserInviteComponent: password field', () => {
  async function open() {
    TestBed.configureTestingModule({
      imports: [UserInviteComponent],
      providers: [
        provideRouter([]),
        { provide: UsersApiService, useValue: { listAll: vi.fn().mockResolvedValue([]), create: vi.fn() } },
        { provide: DepartmentsApiService, useValue: { list: vi.fn().mockResolvedValue({ items: [] }) } },
        { provide: MessageService, useValue: { add: vi.fn() } },
        {
          provide: AuthService,
          useValue: { workspace: () => null, loadWorkspaceStatus: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    });
    const fixture = TestBed.createComponent(UserInviteComponent);
    fixture.componentInstance.signInMode.set('password');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const type = async (value: string) => {
      fixture.componentInstance.password.set(value);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return {
      fixture,
      type,
      input: () => el.querySelector<HTMLInputElement>('#invite-password')!,
      eye: () => el.querySelector<HTMLButtonElement>('.password-eye')!,
      help: () => el.querySelector<HTMLElement>('#invite-password-help'),
    };
  }

  it('IP-F01 SW16: the show-password button sits in the box of the field and says its state', async () => {
    const { fixture, input, eye } = await open();

    expect(eye().parentElement).toBe(input().parentElement);
    expect(input().type).toBe('password');
    expect(eye().getAttribute('aria-label')).toBe('Show password');
    expect(eye().getAttribute('aria-pressed')).toBe('false');
    expect(eye().querySelector('svg')?.getAttribute('data-icon')).toBe('eye');

    eye().click();
    fixture.detectChanges();

    expect(input().type).toBe('text');
    expect(eye().getAttribute('aria-label')).toBe('Hide password');
    expect(eye().getAttribute('aria-pressed')).toBe('true');
    expect(eye().querySelector('svg')?.getAttribute('data-icon')).toBe('eye-off');
  });

  it('IP-F02 SW16: a password that breaks the rule marks the field and the hint', async () => {
    const { type, input, help } = await open();

    // nothing typed: no error look
    expect(input().classList.contains('form-input--bad')).toBe(false);
    expect(input().getAttribute('aria-invalid')).toBeNull();

    await type('learner@yopmail.com'); // long enough, but no number
    expect(input().classList.contains('form-input--bad')).toBe(true);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(help()?.classList.contains('form-help--bad')).toBe(true);

    await type('Learner123');
    expect(input().classList.contains('form-input--bad')).toBe(false);
    expect(input().getAttribute('aria-invalid')).toBeNull();
    expect(help()?.classList.contains('form-help--bad')).toBe(false);
  });

  it('IP-F03 SW16: the rule text is tied to the field for screen readers', async () => {
    const { input, help } = await open();

    expect(help()?.textContent?.trim()).toBe('At least 8 characters, with a letter and a number.');
    expect(input().getAttribute('aria-describedby')).toBe('invite-password-help');
  });
});
