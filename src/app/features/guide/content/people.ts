// src/app/features/guide/content/people.ts
// OP97 topic i "People". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Checked in code: users pages (invite: roles, two sign-in ways, 7-day invite INVITE_TTL_DAYS; import up to
// 500; row menu; bulk actions up to 500; reset link 60 minutes), users-admin.service.ts (deactivate: signed
// out, enrolments kept, removed from cohorts, head cleared; last-admin rule; manager must hold the Manager
// role; no delete), workspace-limits (active, pending, locked count; banner at 90%), departments (delete
// moves people), cohorts (members at that moment, archive has no way back), My Team (direct reports).
// OP157 (batch 40) made the cohort archive and deactivate confirms say the same as this topic.
import { personNumberText } from '../../../core/tenant/person-number';
import { placeDesignations } from '../../../core/tenant/place-designations';
import { GuideSection, GuideTopicContent } from '../guide.types';

const DESIGNATIONS: GuideSection = {
  id: 'designations',
  title: 'Designations by place',
  roles: ['admin'],
  blocks: [
    {
      kind: 'list',
      items: [
        'One person can have designations in several mandals, xetras, zones or regions. Open `Designations`, find the person and press [[Manage]]; or open the person in `Users` and go to the **Designations** tab.',
        'Choose the designation, tick one or more places and press [[Add]]. [[Remove]] takes one away; the others stay. Each change is saved at once.',
        'The highest designation is the one shown on the other pages. A person with one designation can also get another one from the list on the Profile tab: it replaces the old one in the same place. With several, use the **Designations** tab.',
      ],
    },
    { kind: 'cards', items: [{ icon: 'list', name: 'Designations', route: '/designations', roles: ['admin'], text: 'Everyone with their designations and places.' }] },
  ],
};

export const PEOPLE: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Invite people', text: '`Users` › [[+ Invite user]]: name, email, gender and roles, then [[Send invite]].', section: 'users', linkText: 'Users' },
        { title: 'Organise them', text: 'Put people in a **department**, and give them a **reporting manager** if they have one.', section: 'departments', linkText: 'Departments' },
        { title: 'Train a group', text: 'Make a **cohort** and assign a course to it.', section: 'cohorts', linkText: 'Cohorts' },
      ],
    },
  ],
  sections: [
    {
      id: 'users',
      title: 'Users',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            '[[+ Invite user]]: full name, email, gender and roles (**Learner** always, plus **Instructor**, **Manager** or **Workspace Admin**). Choose **Send an invite email** (they set their own password; the link works for 7 days) or **Set a password now** (you give them the password).',
            `Optional: department, designation, ${personNumberText()}, mobile and **reporting manager**. A reporting manager must have the Manager role; their reports then show in **My Team**.`,
            '[[Import people]]: fill the Excel or CSV template, up to 500 people per file. Leave the password empty to send an invite. A department that doesn\'t exist yet is created. You see every row before anything is added.',
            'Row ⋮ menu: [[Edit user]], [[Resend invite]] (a fresh 7-day link), [[Reset password]] (emails a link valid for 60 minutes), [[Deactivate]] or [[Reactivate]].',
            '**Select several** people for [[Enrol in course]], [[Transfer department]], [[Change manager]], [[Activate]] or [[Deactivate]] (up to 500 at a time).',
          ],
        },
        { kind: 'cards', items: [{ icon: 'users', name: 'Users', route: '/users', roles: ['admin'], text: 'Everyone in the workspace: invite, import, edit, deactivate.' }] },
      ],
    },
    // SW48: only in the builds that have the page and the tab.
    ...(placeDesignations() ? [DESIGNATIONS] : []),
    {
      id: 'deactivate',
      title: 'Deactivating someone',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'They are signed out at once and can\'t sign in until reactivated. Their data and enrolments are kept.',
            'They are also taken out of all cohorts and stop being a department head. Reactivating does not put these back.',
            'Deactivated people don\'t count towards your plan\'s user limit. Reactivating needs a free place.',
          ],
        },
        { kind: 'callout', tone: 'note', title: 'No delete', text: 'People can\'t be deleted, only deactivated. The last Workspace Admin can\'t be deactivated or lose the admin role.' },
      ],
    },
    {
      id: 'limit',
      title: "Your plan's user limit",
      roles: ['admin'],
      blocks: [
        { kind: 'p', text: 'Active people, pending invites and locked accounts count. At 90% admins see a banner; at the limit, new people can\'t be added until you upgrade or deactivate someone.' },
      ],
    },
    {
      id: 'departments',
      title: 'Departments',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            '[[+ New department]]: name, optional short code, description and **department head**.',
            'A person is in one {{department}}, or none.',
            '[[Delete department]]: if it has people, choose where to move them first. Past enrolments keep its name.',
          ],
        },
      ],
    },
    {
      id: 'cohorts',
      title: 'Cohorts',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            '[[+ New cohort]]: a named group, such as a joining batch. A person can be in several cohorts.',
            '[[Manage members]]: add people one by one or everyone in a department. Adding a department adds today\'s members only; people who join it later are not added.',
            '**Assign a course to a {{cohort}}:** course **Enrolments** tab › [[Assign learners]] › [[Cohorts]]. Only the people in the cohort at that moment are enrolled; people added to the cohort later are not.',
            '**Archive:** the cohort is hidden from active lists and can\'t be changed. Its members keep their enrolments. There is no way back from archived.',
          ],
        },
      ],
    },
    {
      id: 'my-team',
      title: 'My Team',
      roles: ['manager'],
      blocks: [
        {
          kind: 'list',
          items: [
            'Your **direct reports**: people whose reporting manager is you.',
            'The **My Team** dashboard shows who is overdue, due in the next 7 days or recently completed. The **Team roster** shows each person\'s progress.',
            '[[Enrol team]]: enrol your reports in a published course.',
            'Managers can\'t edit people or see Users, Departments or Cohorts. Ask an admin to change who reports to you.',
          ],
        },
        { kind: 'cards', items: [{ icon: 'team', name: 'My Team', route: '/my-team', roles: ['manager'], text: 'Your direct reports, their progress, and enrolling them in courses.' }] },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: ['admin'],
      blocks: [{ kind: 'fixes', ids: ['manager-not-listed', 'user-limit'] }],
    },
  ],
};
