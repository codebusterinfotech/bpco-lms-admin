// OP174 (batch 7 answer a): a workspace admin's session sends the browser's time zone once; the
// server saves it only while the workspace zone is still unset. Others never send it.
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';

describe('AuthService (admin) browser time zone (OP174)', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  const URL = '/api/v1/admin/tenant-settings/browser-time-zone';
  const me = (roles: string[], extra: Record<string, unknown> = {}) => ({
    id: 'u1', email: 'a@b.test', name: 'A', avatarUrl: null, roles, permissions: {}, unreadNotificationCount: 0,
    tenant: { id: 't1', name: 'Acme', subdomain: 'acme' }, ...extra,
  });
  const loadMe = async (body: object) => {
    const pending = auth.refreshUser();
    http.expectOne('/api/v1/me').flush(body);
    await pending;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('TZA-01 a workspace admin session sends the browser zone once', async () => {
    await loadMe(me(['tenant_admin']));
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    req.flush({ time_zone: 'Asia/Kolkata', filled: true });
    await loadMe(me(['tenant_admin']));
    http.expectNone(URL);
  });

  it('TZA-02 a manager or instructor session never sends it', async () => {
    await loadMe(me(['manager']));
    await loadMe(me(['instructor']));
    http.expectNone(URL);
  });

  it('TZA-03 not sent while the admin must first set up two-factor or change the password', async () => {
    await loadMe(me(['tenant_admin'], { twoFactorSetupRequired: true }));
    await loadMe(me(['tenant_admin'], { passwordChangeRequired: true }));
    http.expectNone(URL);
  });

  it('TZA-04 a failed send stays silent and does not break the session', async () => {
    await loadMe(me(['tenant_admin']));
    http.expectOne(URL).flush({ code: 'x' }, { status: 500, statusText: 'Error' });
    expect(auth.currentUser()?.roles).toEqual(['tenant_admin']);
  });
});
