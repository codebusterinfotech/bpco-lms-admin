// OP157 (user 4a): pickers list everyone, not only the first 100 people the API sends per page.
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UsersApiService } from './users.api.service';

describe('UsersApiService.listAll (OP157)', () => {
  let api: UsersApiService;
  let http: HttpTestingController;
  const people = (from: number, n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `u${from + i}`, name: `Person ${from + i}`, email: `p${from + i}@x.test` }));
  const page = (p: number, items: unknown[], totalPages: number) =>
    ({ items, page: p, pageSize: 100, totalItems: 230, totalPages });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(UsersApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('OP157-U1 reads every page and keeps the filters on each', async () => {
    const pending = api.listAll({ status: 'active,locked' });
    const first = http.expectOne((r) => r.url.endsWith('/users') && r.params.get('page') === '1');
    expect(first.request.params.get('pageSize')).toBe('100');
    expect(first.request.params.get('status')).toBe('active,locked');
    first.flush(page(1, people(1, 100), 3));
    await new Promise((r) => setTimeout(r, 0));
    const p2 = http.expectOne((r) => r.params.get('page') === '2');
    const p3 = http.expectOne((r) => r.params.get('page') === '3');
    expect(p3.request.params.get('status')).toBe('active,locked');
    p2.flush(page(2, people(101, 100), 3));
    p3.flush(page(3, people(201, 30), 3));
    const all = await pending;
    expect(all).toHaveLength(230);
    expect(all[229].id).toBe('u230');
  });

  it('PPL-F06 SW36: course owners and collaborators are asked for by role, each person once, by name', async () => {
    const pending = api.listAuthors();
    http.expectOne((r) => r.params.get('role') === 'tenant_admin' && r.params.get('status') === 'active').flush(page(1, people(1, 2), 1));
    http.expectOne((r) => r.params.get('role') === 'instructor' && r.params.get('status') === 'active').flush(page(1, people(2, 2), 1));
    expect((await pending).map((u) => u.id)).toEqual(['u1', 'u2', 'u3']);
  });

  it('OP157-U2 one page is one call', async () => {
    const pending = api.listAll({ role: 'manager' });
    http.expectOne((r) => r.params.get('role') === 'manager').flush(page(1, people(1, 4), 1));
    expect(await pending).toHaveLength(4);
  });
});
