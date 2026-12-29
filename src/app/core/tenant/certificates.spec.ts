// SW56: with the build setting off, nothing in the admin app names certificates.
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { DashboardApiService, type DashboardSummary } from '../api/dashboard.api.service';
import { ReportsApiService } from '../api/reports.api.service';
import type { PublishReadiness } from '../api/course.types';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { ActivityComponent } from '../../features/dashboard/activity.component';
import { helpSections, setupSteps } from '../../features/dashboard/dashboard-view';
import { ReportsHubComponent } from '../../features/reports/reports-hub.component';
import { deactivateOneMessage } from '../../shared/people-labels';
import { certificatesGuard, shownReadiness, shownSummary } from './certificates';

const WORD = /certificat|signator/i;
const event = (type: string) => ({ id: type, type, actor_display_name: 'A', subject_title: 'B', reference_id: 'C-1', occurred_at: new Date().toISOString() });
const SUMMARY = {
  activity_feed: [event('certificate_issued'), event('course_completed')],
  waiting: [{ type: 'certificates_expiring', count: 1 }, { type: 'learners_overdue', count: 2 }],
} as unknown as DashboardSummary;
const READY = {
  ready: true, blocking_issues: [],
  warnings: [{ code: 'certificate_no_signatory', message: 'Certificates are on' }, { code: 'estimated_duration_missing', message: 'x' }],
  checklist: [{ title: 'Basics', gates: [] }, { title: 'Delivery & certificate', gates: [] }],
} as PublishReadiness;

describe('certificates in the admin app (SW56)', () => {
  afterEach(() => { environment.certificates = true; });

  it('CRT-F01 SW56: the two certificate pages go elsewhere when off, and open when on', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const run = () => TestBed.runInInjectionContext(() => certificatesGuard('/reports')({} as never, {} as never));
    expect(run()).toBe(true);
    environment.certificates = false;
    expect(TestBed.inject(Router).serializeUrl(run() as never)).toBe('/reports');
    const pages = routes.find((r) => r.path === '' && r.children)!.children!.filter((r) => /certificate/.test(r.path ?? ''));
    expect(pages.map((p) => p.path)).toEqual(['reports/certificate-issuance', 'settings/certificates']);
    for (const p of pages) {
      const answers = (p.canActivate ?? []).slice(0, 1).map((g) => TestBed.runInInjectionContext(() => (g as () => unknown)()));
      expect(String(answers[0]), p.path).toMatch(/^\/(reports|settings)$/);
    }
  });

  it('CRT-F02 SW56: dashboard data and texts have no certificates when off, and are untouched when on', () => {
    expect(shownSummary(SUMMARY)).toBe(SUMMARY);
    expect(JSON.stringify(helpSections())).toMatch(WORD);
    environment.certificates = false;
    const s = shownSummary(SUMMARY);
    expect(s.activity_feed!.map((e) => e.type)).toEqual(['course_completed']);
    expect(s.waiting!.map((w) => w.type)).toEqual(['learners_overdue']);
    expect(shownSummary({ activity_feed: null, waiting: null } as DashboardSummary)).toEqual({ activity_feed: null, waiting: null });
    expect(JSON.stringify(helpSections())).not.toMatch(WORD);
    expect(helpSections().length).toBe(5);
    const steps = setupSteps({ logo_set: false, courses: 0, published: 0, learners: 0, assigned: 0, hidden: false });
    expect(JSON.stringify(steps)).not.toMatch(WORD);
    expect(steps.length).toBe(5);
    expect(deactivateOneMessage('A')).not.toMatch(WORD);
    expect(deactivateOneMessage('A')).toContain('enrolments and progress are kept');
  });

  it('CRT-F03 SW56: the publish checklist does not name certificates when off', () => {
    expect(shownReadiness(READY)).toBe(READY);
    environment.certificates = false;
    const r = shownReadiness(READY);
    expect(r.checklist.map((c) => c.title)).toEqual(['Basics', 'Delivery']);
    expect(r.warnings.map((w) => w.code)).toEqual(['estimated_duration_missing']);
  });

  it('CRT-F04 SW56: the Activity page has no Certificates filter or events when off', async () => {
    environment.certificates = false;
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: DashboardApiService, useValue: { getSummary: () => Promise.resolve(SUMMARY) } }] });
    const f = TestBed.createComponent(ActivityComponent);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('A completed B');
    expect(f.nativeElement.textContent).not.toMatch(WORD);
  });

  it('CRT-F05 SW56: the Reports Hub has no certificate report, export or call when off', async () => {
    environment.certificates = false;
    const report = vi.fn().mockResolvedValue({ pagination: { total: 1 } });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAdminRole: true, isManagerRole: false } },
        { provide: ReportsApiService, useValue: { report, complianceSnapshot: () => Promise.resolve({}), listExports: () => Promise.resolve({ data: [] }) } },
      ],
    });
    const f = TestBed.createComponent(ReportsHubComponent);
    f.detectChanges();
    await vi.waitFor(() => expect(report).toHaveBeenCalledTimes(4));
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.report-tile').length).toBe(4);
    expect(f.nativeElement.textContent).not.toMatch(WORD);
  });
});
