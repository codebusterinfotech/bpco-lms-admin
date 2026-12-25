// SW1 single-workspace mode in the admin app (the build setting environment.singleWorkspace).
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { TenantContextService } from './tenant-context.service';

describe('SW1 single-workspace mode (admin app)', () => {
  let http: HttpTestingController;
  const setUp = (single: string | null) => {
    environment.singleWorkspace = single;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  };

  afterEach(() => {
    http.verify();
    environment.singleWorkspace = null;
  });

  it('SW-F04 SW1: the app is on the one workspace at any address', () => {
    setUp('bpco');
    const tenant = TestBed.inject(TenantContextService);
    expect(tenant.subdomain).toBe('bpco');
    expect(tenant.hasTenant).toBe(true);
    expect(tenant.isSingleWorkspace).toBe(true);
  });

  it('SW-F05 SW1: the "Switch workspace" count is 1 and the API is not asked', async () => {
    setUp('bpco');
    expect(await TestBed.inject(AuthService).workspaceCount()).toBe(1);
    http.expectNone('/api/v1/auth/my-workspaces');
  });

  it('SW-F06 SW1: without the setting the count still comes from the API', async () => {
    setUp(null);
    expect(TestBed.inject(TenantContextService).isSingleWorkspace).toBe(false);
    const pending = TestBed.inject(AuthService).workspaceCount();
    http.expectOne('/api/v1/auth/my-workspaces').flush({ workspaces: [{}, {}] });
    expect(await pending).toBe(2);
  });
});
