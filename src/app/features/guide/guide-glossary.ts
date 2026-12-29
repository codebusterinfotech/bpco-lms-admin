// src/app/features/guide/guide-glossary.ts
// OP97: glossary words. Shown as dotted words with a one-line meaning, and on the Glossary page (part 5).
// Each meaning was checked against the app (user-approved mock, 2026-11-27; module, slug and
// collaborator from the approved topic b text, 2026-11-28).
import { forCertificates } from './guide-certificates';
import { GuideTerm } from './guide.types';

export const GUIDE_TERMS: readonly GuideTerm[] = forCertificates([
  { key: 'archived', title: 'Archived', text: 'A course that is read-only and can no longer be assigned. Enrolled learners keep access. There is no way back.', see: 'publishing' },
  { key: 'category', title: 'Category', text: 'A group for courses, such as Safety or Onboarding. Every course has one.', see: 'getting-around' },
  { key: 'collaborator', title: 'Collaborator', text: "Someone an admin added to a course to edit its details, modules, lessons and quizzes. They cannot change Settings, publish, archive or delete the course.", see: 'courses' },
  { key: 'cohort', title: 'Cohort', text: 'A named group of people, such as a joining batch. Assign a course to the whole group at once.', see: 'people' },
  { key: 'department', title: 'Department', text: 'A part of your company, such as Sales. Each person can be in one department, or none.', see: 'people' },
  { key: 'draft', title: 'Draft', text: 'A course still being built. It cannot be assigned until it is published.', see: 'publishing' },
  { key: 'drip', title: 'Drip', text: 'Lessons that open over time or in order, instead of all at once.', see: 'drip' },
  { key: 'enrolment', title: 'Enrolment', text: "One person's place in one course, with their progress and due date.", see: 'enrolments' },
  { key: 'module', title: 'Module', text: 'A section of a course that holds lessons, such as "Introduction".', see: 'courses' },
  { key: 'published', title: 'Published', text: 'A course that is ready. Only published courses can be assigned.', see: 'publishing' },
  { key: 're-enrol', title: 'Re-enrol', text: 'Start a new enrolment for someone whose enrolment was cancelled, expired or completed. The old one is kept.', see: 'enrolments' },
  { key: 'slug', title: 'Slug', text: 'A short name for a course, made from its title. You can change it until you publish; then it is fixed.', see: 'courses' },
  { key: 'signatory', title: 'Signatory', text: 'The person whose name and signature appear on certificates. Without one, certificates wait.', see: 'certificates' },
  { key: 'two-factor', title: 'Two-factor sign-in', text: 'A code from an authenticator app, asked for after your password. Also called 2FA.', see: 'getting-around' },
  { key: 'validity', title: 'Validity', text: "How long a completed course counts. After that the enrolment expires and the course's re-enrolment rule applies.", see: 'enrolments' },
]);

export const guideTerm = (key: string): GuideTerm | undefined => GUIDE_TERMS.find((t) => t.key === key);
