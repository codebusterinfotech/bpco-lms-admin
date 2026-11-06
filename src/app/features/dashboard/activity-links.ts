// src/app/features/dashboard/activity-links.ts
// LF24 (user 2026-11-07, 2a): where an activity event links to, shared by the dashboard feed and the
// Activity page. A certificate opens the certificate report with that certificate's preview open
// (the report reads ?cert=); there is no separate admin certificate page.
import { ActivityEvent } from '../../core/api/dashboard.api.service';

export interface ActivityLink {
  route: string;
  query: Record<string, string>;
}

export function activityLink(e: ActivityEvent): ActivityLink | null {
  if (e.type === 'certificate_issued' && e.reference_id) {
    return { route: '/reports/certificate-issuance', query: { cert: e.reference_id } };
  }
  return null;
}
