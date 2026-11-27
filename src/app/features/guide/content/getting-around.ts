// src/app/features/guide/content/getting-around.ts
// OP97 topic a "Getting around". Text approved by the user 2026-11-27 (docs/product/admin-guide.md).
// Checked in code: admin-layout.component.ts (menu, roles), role.guard.ts (who may open, paused, 2FA),
// admin-layout.component.html and workspace-limits.ts (banner wording).
import { GUIDE_ROLES, GuideTopicContent } from '../guide.types';

export const GETTING_AROUND: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Know your role', text: 'What you see depends on it: admin, instructor or manager.', section: 'who', linkText: 'See the roles' },
        { title: 'Learn the menu', text: 'Four groups: Workspace, Content, Reports, Settings.', section: 'menu', linkText: 'Tour the menu' },
        { title: 'See it as a learner', text: '[[Switch to learner]] shows exactly what your learners see.' },
      ],
    },
  ],
  sections: [
    {
      id: 'who',
      title: 'Who can open it',
      roles: GUIDE_ROLES,
      blocks: [
        { kind: 'p', text: 'The admin panel is for people who run training in your workspace. A person can open it if they have at least one of these roles.' },
        {
          kind: 'roles',
          items: [
            { role: 'admin', text: 'Sees and manages **everything** in the workspace.', chips: ['Every menu item'] },
            { role: 'instructor', text: 'Builds courses: their own and the ones shared with them.', chips: ['Courses', 'Reports', 'Audit log', 'Security'] },
            { role: 'manager', text: 'Looks after a team and their training.', chips: ['My Team', 'Reports', 'Audit log', 'Security'] },
          ],
        },
        { kind: 'callout', tone: 'note', title: 'More than one role?', text: 'You see everything your roles allow. Someone who is only a learner cannot open the admin panel; they use the learner app.' },
      ],
    },
    {
      id: 'menu',
      title: 'The side menu',
      roles: GUIDE_ROLES,
      blocks: [
        { kind: 'p', text: 'Everything sits in four groups. Each card opens that page.' },
        {
          kind: 'cards',
          title: 'Workspace',
          items: [
            { icon: 'dash', name: 'Dashboard', route: '/', roles: ['admin'], text: 'Your starting point: what is waiting for you, recent activity, progress by department, the busiest courses and new joiners. "How these numbers work" explains each number.' },
            { icon: 'users', name: 'Users', route: '/users', roles: ['admin'], text: 'Everyone in the workspace. Invite people, give roles, set their department and manager, deactivate someone who has left.' },
            { icon: 'building', name: 'Departments', route: '/departments', roles: ['admin'], text: 'The parts of your company, such as Sales or Operations. Each person belongs to one {{department}}.' },
            { icon: 'layers', name: 'Cohorts', route: '/cohorts', roles: ['admin'], text: 'Named groups of people, such as a joining batch. Assign a course to a whole {{cohort}} at once.' },
            { icon: 'team', name: 'My Team', route: '/my-team', roles: ['manager'], text: 'The people who report to you, their progress, and enrolling them in courses.' },
          ],
        },
        {
          kind: 'cards',
          title: 'Content',
          items: [
            { icon: 'book', name: 'Courses', route: '/courses', roles: ['admin', 'instructor'], text: 'Create and edit courses, publish them, assign them to people and follow their progress.' },
            { icon: 'tag', name: 'Categories', route: '/course-categories', roles: ['admin'], text: 'Groups for your courses, such as Safety or Onboarding. Every course has a {{category}}.' },
          ],
        },
        {
          kind: 'cards',
          title: 'Reports',
          items: [
            { icon: 'chart', name: 'Reports Hub', route: '/reports', roles: GUIDE_ROLES, text: 'Ready reports on progress, completion, overdue learners and certificates, with downloads.' },
            { icon: 'list', name: 'Audit log', route: '/audit', roles: GUIDE_ROLES, text: "Who did what and when. Instructors see changes to their own courses; managers see their team's sign-ins." },
          ],
        },
        {
          kind: 'cards',
          title: 'Settings',
          items: [
            { icon: 'settings', name: 'General', route: '/settings', roles: ['admin'], text: 'Your workspace logo, whether admins must use {{two-factor|two-factor sign-in}}, and rules for course content: deleting lessons that have learner progress, and how long the files of deleted content are kept.' },
            { icon: 'award', name: 'Certificates', route: '/settings/certificates', roles: ['admin'], text: 'The certificate design and the {{signatory|people who sign it}}.' },
            { icon: 'bell', name: 'Notifications', route: '/notifications-settings', roles: ['admin'], text: 'Which notices are sent to learners and which to admins.' },
            { icon: 'shield', name: 'Security', route: '/settings/security', roles: GUIDE_ROLES, text: 'Your own sign-in: two-factor authentication and your password.' },
          ],
        },
        { kind: 'callout', tone: 'tip', title: 'Tip', text: '[[Switch to learner]] at the bottom of the menu opens the learner app, so you can take your own courses or check what learners see.' },
      ],
    },
    {
      id: 'topbar',
      title: 'The top bar',
      roles: GUIDE_ROLES,
      blocks: [
        {
          kind: 'topbar',
          pins: [
            { title: 'Your workspace.', text: 'The company you are working in right now.' },
            { title: 'Guide.', text: 'Opens this guide from any page.' },
            { title: 'Bell.', text: 'Your notices, such as a certificate waiting for you. [[Mark all read]] clears the count.' },
            { title: 'Your name.', text: '[[Switch workspace]] (only if you belong to more than one workspace) and [[Log out]].' },
          ],
        },
        { kind: 'callout', tone: 'note', title: 'Need more room?', text: 'The arrow button at the top of the side menu makes it narrow.' },
      ],
    },
    {
      id: 'messages',
      title: 'Messages you may see',
      roles: ['admin'],
      blocks: [
        { kind: 'p', text: 'These show at the top of every page, for admins only. Each one says what to do next.' },
        {
          kind: 'banners',
          items: [
            { tone: 'info', banner: 'Your trial ends on **(date)**.', link: 'Choose a plan', whatLabel: 'What to do:', what: 'pick a plan before that date to keep everything running.' },
            { tone: 'due', banner: 'Payment due. Renew by **(date)** to avoid a pause.', link: 'Renew now', whatLabel: 'What to do:', what: 'a renewal payment has not come through. Renew by the date shown.' },
            { tone: 'due', banner: 'You are close to your plan limit: 45 of 50 users.', link: 'Upgrade your plan', whatLabel: 'What it means:', what: 'you have used 90% or more of your users or storage. Upgrade to get more room.' },
            { tone: 'stop', banner: 'Workspace paused', whatLabel: 'What happens:', what: 'only the "Workspace paused" page opens until the workspace is active again.' },
            { tone: 'lock', banner: 'Set up two-factor sign-in', whatLabel: 'What happens:', what: 'if your workspace requires it for admins, you set it up first; then everything opens.' },
          ],
        },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: GUIDE_ROLES,
      blocks: [{ kind: 'fixes', ids: ['cant-open-admin', 'menu-item-missing', 'switch-workspace-missing', 'two-factor-first'] }],
    },
  ],
};
