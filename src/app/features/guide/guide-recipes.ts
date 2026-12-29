// src/app/features/guide/guide-recipes.ts
// OP97 "How do I…?" recipes (user-approved mock, 2026-11-27). Every button and rule checked in code:
// courses list "New course" (title, category, short description), builder "Add module", "Add lesson",
// "Publish course", publish checklist (publish-validator.service.ts: cover, category, modules, lessons);
// assign-learners-modal (Individuals, Cohorts, Departments tabs, "Next: due date", "Next: review",
// "Assign N learners"; only published courses: admin-enrolments.service.ts); re-enrol-modal
// ("Preserve completed lessons", "Start fresh", "Re-enrol learner"; OP144 rule); signatory-modal
// ("Full name", "Designation", optional signature, "Set as default signatory"); user-edit "Deactivate",
// users "Show deactivated", deactivated sign-in refused (AUTH_ACCOUNT_DEACTIVATED).
import { forCertificates } from './guide-certificates';
import { GuideRecipe } from './guide.types';

export const GUIDE_RECIPES: readonly GuideRecipe[] = forCertificates([
  {
    id: 'first-course', icon: 'book', title: 'Add your first course', summary: 'From empty to ready to assign.', roles: ['admin', 'instructor'], minutes: 5,
    steps: [
      { text: 'Go to `Courses` and click [[New course]]. Give it a title, a {{category}} and a short description.', open: { label: 'Open Courses', route: '/courses' } },
      { text: 'Click [[Add module]], then [[Add lesson]] inside it. Add as many as you need.' },
      { text: 'Add a cover image. Every module needs at least one lesson, and every lesson its content. The publish checklist shows anything still missing.' },
      { text: 'Click [[Publish course]].' },
    ],
    done: 'The course is {{published}} and can now be assigned.',
    next: 'assign-department',
  },
  {
    id: 'assign-department', icon: 'building', title: 'Assign a course to a department', summary: 'Everyone in Sales, in one go.', roles: ['admin'], minutes: 2,
    steps: [
      { text: 'Open the course from `Courses`. It must be {{published}}.', open: { label: 'Open Courses', route: '/courses' } },
      { text: 'Open the [[Enrolments]] tab, click [[Assign learners]] and open the [[Departments]] tab. [[Individuals]] and [[Cohorts]] work the same way.' },
      { text: 'Tick the department and click [[Next: due date]]. Choose a due date or no due date, then click [[Next: review]].' },
      { text: 'Check the counts (**Will create**, **Will update**, **Will skip**) and click the assign button. It shows how many learners, for example [[Assign 12 learners]].' },
    ],
    done: 'Each person gets their own {{enrolment}} and shows up in the course\'s enrolment list.',
  },
  {
    id: 're-enrol', icon: 'userplus', title: 'Re-enrol someone', summary: 'A fresh start after a cancel, expiry or completion.', roles: ['admin'], minutes: 2,
    steps: [
      { text: 'Open the course, then its enrolment list, then the person.', open: { label: 'Open Courses', route: '/courses' } },
      { text: 'Click [[Re-enrol]]. It is offered only when the enrolment was cancelled, expired or completed, the course is not archived, and the person has no newer active enrolment in the course.' },
      { text: 'Choose [[Preserve completed lessons]] or [[Start fresh]], set the new due date, then click [[Re-enrol learner]].' },
    ],
    done: 'The page switches to the new enrolment. The old one stays in the list.',
  },
  {
    id: 'signatory', icon: 'award', title: 'Change who signs certificates', summary: 'Name, designation and signature.', roles: ['admin'], minutes: 2,
    steps: [
      { text: 'Go to `Settings › Certificates`.', open: { label: 'Open Certificates', route: '/settings/certificates' } },
      { text: 'Click [[Add signatory]] and fill in **Full name** and **Designation**. The signature image is optional.' },
      { text: 'Tick **Set as default signatory** and save. The default {{signatory}} signs every certificate unless a course chooses someone else.' },
    ],
    done: 'Certificates that were waiting for a signatory are issued, and learners are told as each one is ready.',
  },
  {
    id: 'deactivate', icon: 'users', title: 'Deactivate someone who left', summary: 'They can no longer sign in.', roles: ['admin'], minutes: 1,
    steps: [
      { text: 'Go to `Users` and open the person.', open: { label: 'Open Users', route: '/users' } },
      { text: 'Click [[Deactivate]] and confirm.' },
    ],
    done: 'They can no longer sign in. To see deactivated people again, tick [[Show deactivated]] on Users.',
  },
]);

export const guideRecipe = (id: string): GuideRecipe | undefined => GUIDE_RECIPES.find((r) => r.id === id);
