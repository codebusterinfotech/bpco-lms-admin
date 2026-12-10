// OP162 (user 2026-12-10, b): every list that the API sends at most 100 (or 200) at a time is read
// to the end: course and cohort pickers, report filters and rows, the manager wizard, the team
// roster, the Courses list page and the quiz attempts list. Same idea as OP157 for people.
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { allPages } from './all-pages';
import { CohortsApiService } from './cohorts.api.service';
import { CoursesApiService } from './courses.api.service';
import { MyTeamApiService } from './my-team.api.service';
import { QuizAnalyticsApiService } from './quiz-analytics.api.service';
import { ReportsApiService } from './reports.api.service';

describe('Lists read to the end (OP162)', () => {
  let http: HttpTestingController;
  const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${from + i}` }));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** Answers page 1, then pages 2..n (asked together), in a { data, pagination } list. */
  const servePages = async (match: (r: TestRequest) => boolean, sizes: number[]) => {
    const total = sizes.reduce((a, b) => a + b, 0);
    let from = 1;
    for (let p = 1; p <= sizes.length; p++) {
      if (p === 2) await tick();
      const req = http.match((r) => match({ request: r } as TestRequest) && r.params.get('page') === String(p));
      expect(req).toHaveLength(1);
      req[0].flush({ data: rows(from, sizes[p - 1]), pagination: { page: p, page_size: 100, total, total_pages: sizes.length } });
      from += sizes[p - 1];
    }
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('OP162-U1 allPages: one call for one page; every page, in order, for more', async () => {
    const one = await allPages(async () => ({ items: [1, 2], totalPages: 1 }));
    expect(one).toEqual([1, 2]);
    const asked: number[] = [];
    const three = await allPages(async (p) => { asked.push(p); return { items: [p * 10, p * 10 + 1], totalPages: 3 }; });
    expect(three).toEqual([10, 11, 20, 21, 30, 31]);
    expect(asked.sort()).toEqual([1, 2, 3]);
  });

  it('OP162-U2 courses: follows the cursor to the end, 100 at a time, keeping the filters', async () => {
    const pending = TestBed.inject(CoursesApiService).listAll({ status: 'published', sort: 'title_asc' });
    const pages: [string | null, number, string | null][] = [[null, 100, 'c2'], ['c2', 100, 'c3'], ['c3', 7, null]];
    let from = 1;
    for (const [cursor, n, next] of pages) {
      await tick();
      const [req] = http.match((r) => r.url.endsWith('/admin/courses') && r.params.get('cursor') === cursor);
      expect(req.request.params.get('limit')).toBe('100');
      expect(req.request.params.get('status')).toBe('published');
      expect(req.request.params.get('sort')).toBe('title_asc');
      req.flush({ items: rows(from, n), page: { next_cursor: next, has_more: !!next } });
      from += n;
    }
    const all = await pending;
    expect(all).toHaveLength(207);
    expect(all[206]).toEqual({ id: 'r207' });
  });

  it('OP162-U3 cohorts: every page of 100, keeping the filters', async () => {
    const pending = TestBed.inject(CohortsApiService).listAll({ status: 'active' } as never);
    const first = http.expectOne((r) => r.url.endsWith('/cohorts') && r.params.get('page') === '1');
    expect(first.request.params.get('pageSize')).toBe('100');
    expect(first.request.params.get('status')).toBe('active');
    first.flush({ items: rows(1, 100), page: 1, pageSize: 100, totalItems: 130, totalPages: 2 });
    await tick();
    http.expectOne((r) => r.params.get('page') === '2').flush({ items: rows(101, 30), page: 2, pageSize: 100, totalItems: 130, totalPages: 2 });
    expect(await pending).toHaveLength(130);
  });

  it('OP162-U4 manager lists (wizard courses, team members, roster): every page of 100', async () => {
    const team = TestBed.inject(MyTeamApiService);
    const cases: [string, () => Promise<unknown[]>, string][] = [
      ['enrol courses', () => team.enrolCoursesAll({ search: 'x' }), '/admin/enrol/courses'],
      ['direct reports', () => team.directReportsAll({ course_id: 'c' }), '/admin/my-team/direct-reports'],
      ['roster', () => team.rosterAll({ status: 'active' }), '/admin/my-team'],
    ];
    for (const [name, call, path] of cases) {
      const pending = call();
      await servePages((t) => t.request.url.endsWith(path) && t.request.params.get('page_size') === '100', [100, 100, 5]);
      expect({ name, n: (await pending).length }).toEqual({ name, n: 205 });
    }
  });

  it('OP162-U5 report rows and quiz attempts: every page', async () => {
    const reports = TestBed.inject(ReportsApiService);
    const rowsPending = reports.reportAll('department-summary', { course_id: 'c' });
    await servePages((t) => t.request.url.includes('/department-summary') && t.request.params.get('course_id') === 'c', [100, 20]);
    expect(await rowsPending).toHaveLength(120);

    const attempts = TestBed.inject(QuizAnalyticsApiService).quizAttemptsAll('q1');
    await servePages((t) => t.request.url.endsWith('/quizzes/q1/attempts') && t.request.params.get('page_size') === '100', [100, 100, 100, 1]);
    expect(await attempts).toHaveLength(301);
  });
});
