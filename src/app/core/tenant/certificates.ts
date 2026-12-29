// SW56 certificates in the admin app.
//
// The build setting `environment.certificates`. It is false in the builds of this client copy
// (`environment.single.ts`, `.staging.ts`, `.prod.ts`), where the workspace gives no certificates:
// no menu item, page, report, number, notice or help text names them. Records in the Audit log stay
// readable. true = the normal product, and that is what the test suites run (`environment.ts`).
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { DashboardSummary } from '../api/dashboard.api.service';
import type { PublishReadiness } from '../api/course.types';
import { environment } from '../../../environments/environment';

/** Whether certificates are shown. Read when a screen opens. */
export function certificatesShown(): boolean {
  return environment.certificates === true;
}

/** A certificate page opened by its address goes to `instead` while certificates are not shown. */
export const certificatesGuard = (instead: string): CanActivateFn => () =>
  certificatesShown() || inject(Router).parseUrl(instead);

/** The dashboard data without certificate events and waiting rows, while certificates are not shown. */
export function shownSummary(s: DashboardSummary): DashboardSummary {
  if (certificatesShown()) return s;
  return {
    ...s,
    activity_feed: s.activity_feed?.filter((e) => e.type !== 'certificate_issued') ?? s.activity_feed,
    waiting: s.waiting?.filter((w) => w.type !== 'certificates_expiring') ?? s.waiting,
  };
}

/** The publish checklist without the certificate words and warning, while certificates are not shown. */
export function shownReadiness(r: PublishReadiness): PublishReadiness {
  if (certificatesShown()) return r;
  return {
    ...r,
    warnings: r.warnings.filter((w) => w.code !== 'certificate_no_signatory'),
    checklist: r.checklist.map((c) => ({ ...c, title: c.title.replace(' & certificate', '') })),
  };
}
