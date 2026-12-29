// src/app/features/guide/guide-fixes.ts
// OP97 "Why can't I…?" fixes (user-approved mock, 2026-11-27). Each reason checked in code:
// role.guard.ts (learner-only refused, two-factor setup first), admin-layout.component.ts (menu by role,
// Switch workspace only with more than one), settings "Require two-factor authentication for admins",
// admin-enrolments.service.ts (only published courses can be assigned; Re-enrol refused while a newer
// enrolment is active, OP144), certificate-issuer.service.ts and certificates-settings (waiting with no
// default signatory; issued once one is set).
import { forCertificates } from './guide-certificates';
import { GuideFix } from './guide.types';

export const GUIDE_FIXES: readonly GuideFix[] = forCertificates([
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
    why: 'Re-enrol is for a cancelled, expired or completed enrolment on a course that is not archived, and the person must have no newer active enrolment in the course.',
    fix: 'If it says "Already re-enrolled", click [[Open current enrolment]] under it to go to the active one.',
  },
  {
    id: 'certificate-waiting', topic: 'certificates', roles: ['admin'],
    question: 'A certificate was not issued',
    why: 'There is no default {{signatory}}, so the certificate is waiting.',
    fix: 'In `Settings › Certificates` click [[Add signatory]] and tick **Set as default signatory**. Waiting certificates are then issued.',
  },
  // Topic c (approved 2026-11-28): publish-validator.service.ts (every gate must pass), courses.service.ts
  // (slug_locked after publish; archived courses read-only, no way back).
  {
    id: 'cant-publish', topic: 'publishing', roles: ['admin', 'instructor'],
    question: "I can't click Publish course",
    why: 'Something in the publish checklist is still red.',
    fix: 'The number on the [[Publish]] button shows how many items are left. Fix each red item; then [[Publish course]] works.',
  },
  {
    id: 'slug-locked', topic: 'publishing', roles: ['admin', 'instructor'],
    question: "I can't change the slug",
    why: 'The course is {{published}}. The {{slug}} is fixed at publish so links to it keep working.',
    fix: 'Nothing to fix. The slug can be changed only while the course is a draft.',
  },
  {
    id: 'archived-read-only', topic: 'publishing', roles: ['admin', 'instructor'],
    question: "I can't edit this course",
    why: 'It is {{archived}}. Archived courses are read-only.',
    fix: 'There is no way back from archived. Learners already enrolled keep their access.',
  },
  // Topic d (approved 2026-11-28): course-builder unlockLevel (Unlocks only in scheduled modes, at the
  // chosen granularity), drip.service.ts (locks from the course's drip rules).
  {
    id: 'unlocks-missing', topic: 'drip', roles: ['admin', 'instructor'],
    question: "I can't see the Unlocks field",
    why: 'It shows only when the drip mode is **Scheduled** or **Scheduled + sequential**, and only at the granularity you chose: on the module page for per module, in Lesson settings for per lesson.',
    fix: 'Change the drip mode in the course **Settings** tab › Drip mode.',
  },
  {
    id: 'lesson-locked', topic: 'drip', roles: ['admin', 'instructor'],
    question: 'A learner says a lesson is locked',
    why: 'A {{drip}} rule is holding it. Their lesson list shows the reason or the date.',
    fix: "Check the course's drip mode, and the unlock days or dates in the Content tab.",
  },
  // Topic e (approved 2026-11-28): course-builder Assign learners disabled until published.
  {
    id: 'assign-greyed', topic: 'enrolments', roles: ['admin'],
    question: "I can't click Assign learners",
    why: 'The course is still a {{draft}}. The button turns on once the course is published.',
    fix: 'Publish it first (see ((publishing))).',
  },
  // Topic h (approved 2026-11-28): certificate-issuer snapshots at issue; re-issue refreshes them.
  {
    id: 'cert-name-wrong', topic: 'certificates', roles: ['admin'],
    question: "A learner's name is wrong on their certificate",
    why: 'Certificates keep the details from the day they were issued.',
    fix: 'Correct the name in `Users`, then [[Re-issue]] the certificate in `Reports Hub › Certificate Issuance`.',
  },
  // Topic i (approved 2026-11-28): users-admin.service.ts (reporting manager must hold the Manager role),
  // workspace-limits (user limit).
  {
    id: 'manager-not-listed', topic: 'people', roles: ['admin'],
    question: "I can't pick someone as reporting manager",
    why: 'Only people with the Manager role are listed.',
    fix: 'Give them the Manager role in [[Edit user]] first.',
  },
  {
    id: 'user-limit', topic: 'people', roles: ['admin'],
    question: "I can't add a new person",
    why: "Your plan's user limit is reached.",
    fix: 'Upgrade your plan, or deactivate someone who has left.',
  },
  // Topic f (approved 2026-11-28): lessons.service.ts (progress blocks a delete unless the workspace setting
  // is on), workspace-limits (storage full refuses uploads), upload limits.
  {
    id: 'lesson-cant-delete', topic: 'storage', roles: ['admin', 'instructor'],
    question: "I can't delete a lesson",
    why: 'Learners have started it.',
    fix: 'An admin can turn on **Allow deleting lessons that have learner progress** in `Settings › General`.',
  },
  {
    id: 'upload-refused', topic: 'storage', roles: ['admin', 'instructor'],
    question: "I can't upload a file",
    why: 'Storage is full, or the file is over its size limit.',
    fix: 'Upgrade your plan or delete old content; check the limit shown in the upload box.',
  },
  // OP97 topic g Quizzes (batch 40, after the quiz audit OP160).
  {
    id: 'quiz-out-of-attempts', topic: 'quizzes', roles: ['admin', 'instructor'],
    question: 'A learner has used all their quiz attempts',
    why: 'Max attempts is reached and they have not passed.',
    fix: 'An admin opens their enrolment detail and clicks [[Give one more attempt]]. They can start it at once.',
  },
  {
    id: 'quiz-cooldown', topic: 'quizzes', roles: ['admin', 'instructor'],
    question: "A learner can't start the quiz again yet",
    why: 'A cooldown between attempts is set.',
    fix: 'They can start once the hours have passed, or lower the cooldown in Quiz configuration. An extra attempt from an admin starts at once.',
  },
  {
    id: 'quiz-retake-after-pass', topic: 'quizzes', roles: ['admin', 'instructor'],
    question: "A learner who passed can't retake the quiz",
    why: '**Allow retakes after passing** is Off for this quiz.',
    fix: 'Turn it on in Quiz configuration.',
  },
  {
    id: 'quiz-question-delete', topic: 'quizzes', roles: ['admin', 'instructor'],
    question: "I can't delete a quiz question",
    why: 'Learners have already answered it, and their attempts keep their answers.',
    fix: 'Edit its text or options instead.',
  },
]);

/** Fixes shown on the Guide home. */
export const GUIDE_HOME_FIXES: readonly string[] = forCertificates(['cant-open-admin', 'cant-assign', 're-enrol-greyed', 'certificate-waiting']);

export const guideFix = (id: string): GuideFix | undefined => GUIDE_FIXES.find((f) => f.id === id);
