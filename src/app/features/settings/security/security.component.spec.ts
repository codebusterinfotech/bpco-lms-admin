// Security page: the note after changing your own password (AuthService, toast and router mocked).
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../../core/auth/auth.service';
import { SecurityComponent } from './security.component';

describe('SecurityComponent', () => {
  it('SEC24: after a password change the note says the billing account has its own password', async () => {
    const add = vi.fn();
    const navigate = vi.fn().mockResolvedValue(true);
    const confirmOwnPasswordOtp = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [SecurityComponent],
      providers: [
        { provide: AuthService, useValue: { confirmOwnPasswordOtp, twoFactorStatus: vi.fn().mockResolvedValue(null) } },
        { provide: MessageService, useValue: { add } },
        { provide: Router, useValue: { navigate } },
      ],
    });
    const component = TestBed.createComponent(SecurityComponent).componentInstance;
    component.otpForm.setValue({ otp: '123456', newPassword: 'Fresh@12345' });

    await component.confirmOtp();

    expect(confirmOwnPasswordOtp).toHaveBeenCalledWith('123456', 'Fresh@12345');
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Password changed',
        detail:
          'Every session was signed out. Please sign in again. Your billing account (account.elevityhub.com) has its own password: change it there too if someone may know it.',
      }),
    );
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
