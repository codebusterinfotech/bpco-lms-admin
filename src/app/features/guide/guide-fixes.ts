// src/app/features/guide/guide-fixes.ts
// OP97 "Why can't I…?" fixes (user-approved mock, 2026-11-27). Each reason checked in code:
// role.guard.ts (learner-only refused, two-factor setup first), admin-layout.component.ts (menu by role,
// Switch workspace only with more than one), settings "Require two-factor authentication for admins",
// admin-enrolments.service.ts (only published courses can be assigned; Re-enrol refused while a newer
// enrolment is active, OP144), certificate-issuer.service.ts and certificates-settings (waiting with no
// default signatory; issued once one is set).
import { GuideFix } from './guide.types';

export const GUIDE_FIXES: readonly GuideFix[] = [
  {
    id: 'cant-open-admin', topic: 'getting-around', roles: ['admin', 'instructor', 'manager'],
    question: "I can't open the admin panel",
    why: 'Your account has only the learner role.',
    fix: 'Ask an admin to give you the admin, instructor or manager role in `Users`. Until then, use the learner app.',
  },
  {
    id: 'menu-item-missing', topic: 'getting-around', roles: ['admin', 'instructor', 'manager'],
    question: 'Users or Courses is missing from my menu',
    why: 'The menu shows only what your role allows. Instructors see Courses; managers see My Team.',
    fix: 'If you need more, ask an admin to add a role to your account.',
  },
  {
    id: 'switch-workspace-missing', topic: 'getting-around', roles: ['admin', 'instructor', 'manager'],
    question: 'Switch workspace is missing',
    why: 'You belong to only one workspace.',
    fix: 'Nothing to fix. It appears when you join a second workspace.',
  },
  {
    id: 'two-factor-first', topic: 'getting-around', roles: ['admin'],
    question: 'Every page sends me to two-factor setup',
    why: 'Your workspace requires {{two-factor|two-factor sign-in}} for admins.',
    fix: 'Set it up once; then every page opens. Admins can change the rule in `Settings › General`.',
  },
  {
    id: 'cant-assign', topic: 'enrolments', roles: ['admin', 'manager'],
    question: "I can't assign a course",
    why: 'The course is still a {{draft}}. Only published courses can be assigned.',
    fix: 'Publish the course first, then assign it.',
  },
  {
    id: 're-enrol-greyed', topic: 'enrolments', roles: ['admin'],
    question: 'Re-enrol is greyed out',
    why: 'Re-enrol is for a cancelled or expired enrolment, and the person must have no newer active enrolment in the course.',
    fix: 'If it says "Already re-enrolled", click [[Open current enrolment]] under it to go to the active one.',
  },
  {
    id: 'certificate-waiting', topic: 'certificates', roles: ['admin'],
    question: 'A certificate was not issued',
    why: 'There is no default {{signatory}}, so the certificate is waiting.',
    fix: 'In `Settings › Certificates` click [[Add signatory]] and tick **Set as default signatory**. Waiting certificates are then issued.',
  },
];

/** Fixes shown on the Guide home. */
export const GUIDE_HOME_FIXES: readonly string[] = ['cant-open-admin', 'cant-assign', 're-enrol-greyed', 'certificate-waiting'];

export const guideFix = (id: string): GuideFix | undefined => GUIDE_FIXES.find((f) => f.id === id);
