// Unit tests for the admin AuthService 2FA parts (HTTP mocked).
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';

describe('AuthService (admin) two-factor', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  const workspace = { status: 'active', trialEndsAt: null, graceEndsAt: null, pausedAt: null, pauseReason: null, deletesAt: null, billingUrl: 'x' };
  /** Sign-in also reads the workspace status (BP-1.7). */
  const answerWorkspaceStatus = async () => {
    await new Promise((r) => setTimeout(r, 0));
    http.expectOne('/api/v1/workspace-status').flush(workspace);
  };
  const user = { id: 'u1', email: 'a@b.test', name: 'A', avatarUrl: null, roles: ['tenant_admin'], tenantId: 't1', subdomain: 'acme' };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  it('verifyTwoFactor sends the trust choice and remembers that setup is required', async () => {
    const pending = auth.verifyTwoFactor('ch1', ' 123456 ', true);
    const req = http.expectOne('/api/v1/auth/2fa/verify');
    expect(req.request.body).toEqual({ challengeToken: 'ch1', code: '123456', trustDevice: true });
    req.flush({ user, redirectTo: '/admin', twoFactorSetupRequired: true });
    await answerWorkspaceStatus();
    await pending;
    expect(auth.twoFactorSetupRequired()).toBe(true);
  });

  it('a /me without the flag clears "setup required"', async () => {
    const pending = auth.verifyTwoFactor('ch1', '123456', false);
    http.expectOne('/api/v1/auth/2fa/verify').flush({ user, redirectTo: '/admin', twoFactorSetupRequired: true });
    await answerWorkspaceStatus();
    await pending;
    // completeLogin() fires a background /me; answer it as "enrolled".
    http.expectOne('/api/v1/me').flush({ ...user, roles: ['tenant_admin'], permissions: {}, unreadNotificationCount: 0, twoFactorSetupRequired: false, tenant: { id: 't1', name: 'Acme', subdomain: 'acme' } });
    await new Promise((r) => setTimeout(r, 0));
    expect(auth.twoFactorSetupRequired()).toBe(false);
  });
});
