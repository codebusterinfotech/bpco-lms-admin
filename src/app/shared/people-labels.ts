// OP157: one place for how people's roles are named and what deactivating does, so the
// Users list, the Edit page, cohort members and the import never say different things.
// What deactivating does is in bpco-lms-api users-admin.service.ts deactivateIn():
// signed out, sign-in links stop, taken out of every cohort, no longer department head;
// enrolments, progress and certificates are kept. Reactivating puts back neither (user 2a).

import { certificatesShown } from '../core/tenant/certificates';

export const ROLE_LABEL: Readonly<Record<string, string>> = {
  tenant_admin: 'Workspace Admin',
  manager: 'Manager',
  instructor: 'Instructor',
  learner: 'Learner',
};

/** The role's screen name; an unknown role word shows as it is. */
export function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role;
}

const deactivateEffects = () =>
  (certificatesShown() ? 'Their enrolments, progress and certificates are kept.' : 'Their enrolments and progress are kept.') +
  ' They are taken out of every cohort and are no longer a department head. Reactivating does not put these back, so add them again by hand.';

export function deactivateOneMessage(name: string): string {
  return `Deactivate ${name}? They are signed out at once and can't sign in until reactivated. ${deactivateEffects()}`;
}

export function deactivateManyMessage(count: number): string {
  return `Deactivate ${count} selected ${count === 1 ? 'person' : 'people'}? They are signed out at once and can't sign in until reactivated. ${deactivateEffects()}`;
}

/** OP157 (user 1b): there is no un-archive, so both Archive buttons (list row and Edit page) say so. */
export function archiveCohortMessage(name: string): string {
  return `Archive “${name}”? Members keep their enrolments. The cohort can no longer be edited or have members added or removed, and it shows only under the Archived filter. Archiving can't be undone.`;
}
