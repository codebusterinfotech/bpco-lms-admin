// src/app/features/guide/content/enrolments.ts
// OP97 topic e "Enrolments". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Checked in code: assign-learners-modal (targets, due date choices, Will create / update / skip), bulk
// "Enrol in course" on Users, My Team enrol wizard, API admin-enrolments.service.ts (published only,
// created / updated_due_date / skipped_duplicate, deactivated skipped, cohort and department members at
// that moment), overdue.service.ts (hourly), cancel (progress kept, audit reason), re-enrol (OP144 rule,
// preserve or fresh, old enrolment kept), enrolment-expiry.service.ts (hourly), course settings
// (validity, re-enrolment policy, after access ends), sent-notices.ts (in-app notices).
// OP159 (batch 40): earlier finished, cancelled or expired enrolments are skipped; card "Days from today".
import { GuideTopicContent } from '../guide.types';

export const ENROLMENTS: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Open the course', text: 'Open a published course › **Enrolments** tab › [[Assign learners]].', section: 'ways', linkText: 'Ways to enrol' },
        { title: 'Pick people and a due date', text: 'Pick people under [[Individuals]], [[Cohorts]] or [[Departments]], then choose a due date.', section: 'due', linkText: 'Due dates' },
        { title: 'Review and assign', text: 'Check **Will create**, **Will update** and **Will skip** on the Review step, then click the assign button.', section: 'outcomes', linkText: 'What the counts mean' },
      ],
    },
  ],
  sections: [
    {
      id: 'ways',
      title: 'Three ways to enrol people',
      roles: ['admin', 'manager'],
      blocks: [
        {
          kind: 'cards',
          items: [
            { icon: 'book', name: 'Courses', route: '/courses', roles: ['admin'], text: 'Course › **Enrolments** tab › [[Assign learners]]: individuals, cohorts and departments together, with a due date. The usual way.' },
            { icon: 'users', name: 'Users', route: '/users', roles: ['admin'], text: 'Select people › **Actions** › [[Enrol in course]]: quick, with no due date.' },
            { icon: 'team', name: 'My Team', route: '/my-team', roles: ['manager'], text: '[[Enrol team]]: your direct reports, with an optional due date.' },
          ],
        },
        { kind: 'p', text: 'Without choosing people: tick the gender (Male, Female or both) and the designations in the course under **Settings › Audience**. Everybody with a ticked designation and gender gets the course; without a gender tick nobody does. People who get the designation later get it too. Taking the tick off hides it from them, also from people who started or finished it; their progress is kept and comes back when you tick again. **History** at the end of that card shows who changed a tick, when, and who got or lost the course.' },
        { kind: 'p', text: 'Only {{published}} courses can be assigned. Deactivated people are always left out.' },
      ],
    },
    {
      id: 'outcomes',
      title: 'Who is created, updated or skipped',
      roles: ['admin', 'manager'],
      blocks: [
        {
          kind: 'list',
          items: [
            '**Not enrolled yet:** a new {{enrolment}} is created.',
            '**Finished, cancelled or expired before** in this course: skipped. A cancelled, expired or completed one can be re-enrolled from their enrolment page.',
            '**Already active in the course** with the same due date: skipped.',
            '**Already active** with a different due date: their due date is changed to the new one.',
            'The Review step shows these counts before anything is saved.',
            'People picked twice (for example in a {{cohort}} and a {{department}}) are enrolled once.',
            'Enrolling a cohort or department enrols the people in it at that moment. People who join later are not enrolled automatically.',
          ],
        },
      ],
    },
    {
      id: 'due',
      title: 'Due dates',
      roles: ['admin', 'manager'],
      blocks: [
        {
          kind: 'list',
          items: [
            'When assigning: **No due date**, **Days from today** (1 to 365 days, counted from the day you assign), **Specific date**, or **Use course default**.',
            '**Course default:** course **Settings** tab › Default due date (days after enrolment). Used by Users › Enrol in course, a manager\'s Enrol team and auto re-enrol, and suggested in Assign learners.',
            '[[Change due date]] (on a row or for several rows): clear it, pick a date, or extend it by a number of days.',
            '**Overdue:** an active enrolment past its due date. It is checked every hour. Learners can still finish after the due date.',
            '**Reminders:** [[Send reminder]] on a learner\'s enrolment detail sends an in-app reminder with their progress and due date, at most once a day per learner. There are no automatic reminders.',
          ],
        },
      ],
    },
    {
      id: 'statuses',
      title: 'Enrolment statuses',
      roles: ['admin', 'manager'],
      blocks: [
        {
          kind: 'table',
          head: ['Status', 'Meaning'],
          rows: [
            ['**Active**', 'Learning now. Can be overdue.'],
            ['**Completed**', 'Finished all the required lessons.'],
            ['**Expired**', 'A completion whose {{validity}} period has run out.'],
            ['**Cancelled**', 'Ended by an admin.'],
          ],
        },
      ],
    },
    {
      id: 'tab',
      title: 'The Enrolments tab and enrolment detail',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'The tab shows the totals (enrolled, completed, overdue, not started), filters, and one row per enrolment with its status, source, progress and due date.',
            '[[View learner detail]] shows their progress by module and lesson, quiz attempts, time spent and assignment history, and (for admins) [[Change due date]], [[Re-enrol]], [[Send reminder]] and [[Cancel enrolment]].',
            'Instructors can see the tab for their courses but can\'t change enrolments.',
          ],
        },
      ],
    },
    {
      id: 'cancel',
      title: 'Cancelling an enrolment',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'Admins only, for active enrolments. You can add a reason; it is kept in the Audit log.',
            'Their completed lessons, quiz scores and time spent are kept. In the learner app the course shows **Access ended**.',
          ],
        },
        { kind: 'callout', tone: 'warn', title: 'No undo', text: 'To give them the course again, [[Re-enrol]].' },
      ],
    },
    {
      id: 're-enrol',
      title: 'Re-enrolling',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'For a cancelled, expired or completed enrolment, when the learner has no other active enrolment in the course; not on archived courses. Otherwise you see **Already re-enrolled** with [[Open current enrolment]].',
            '**Preserve completed lessons** (recommended): finished lessons stay done; quizzes must be taken again. **Start fresh:** back to 0%.',
            'Choose a new due date. A new enrolment is made; the old one stays as it was. Drip timing starts again from the new enrolment.',
            'The learner gets an in-app notice.',
          ],
        },
      ],
    },
    {
      id: 'validity',
      title: 'Validity, expiry and what learners keep',
      roles: ['admin'],
      blocks: [
        { kind: 'p', text: 'Course **Settings** tab:' },
        {
          kind: 'list',
          items: [
            '**Validity period** (days after completion): how long a completion counts. When it runs out, the enrolment becomes Expired (checked every hour). Empty means a completion never expires. A change applies to completions after the change.',
            '**Re-enrolment policy** when a completion expires: **None** (it just shows as Expired), **Notify only** (the learner and admins get a notice; an admin re-enrols them) or **Auto re-enrol** (enrolled again at once, starting fresh, with the course\'s default due date). If auto re-enrol can\'t run (for example the course is not published), admins get a notice instead.',
            '**After access ends** (expired or cancelled): **Completed lessons only** (recommended), **All lessons, read-only**, or **No lessons**. Progress never changes after access ends.',
          ],
        },
      ],
    },
    {
      id: 'notices',
      title: 'Notices learners get',
      roles: ['admin', 'manager'],
      blocks: [
        { kind: 'p', text: 'All in the app (the bell): **Course assigned**, **Course reminder**, **Course completed**, **Enrolled again** and **Training expired**. Admins can switch most of them off in `Settings › Notifications`.' },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: ['admin', 'manager'],
      blocks: [{ kind: 'fixes', ids: ['cant-assign', 'assign-greyed', 're-enrol-greyed'] }],
    },
  ],
};
