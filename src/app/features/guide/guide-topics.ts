// src/app/features/guide/guide-topics.ts
// OP97: the guide's topic list, in menu order. Topics are written one by one; until then they are "soon".
import { forCertificates } from './guide-certificates';
import { GUIDE_ROLES, GuideGroup, GuideTopic } from './guide.types';
import { brandText } from '../../core/brand/brand';

export const GUIDE_HOME_ID = 'home';

export const GUIDE_GROUPS: readonly GuideGroup[] = [
  { id: 'start', label: 'Start here' },
  { id: 'build', label: 'Build courses' },
  { id: 'run', label: 'Run training' },
  { id: 'safe', label: 'Settings and safety' },
  { id: 'ref', label: 'Reference' },
];

export const GUIDE_TOPICS: readonly GuideTopic[] = forCertificates([
  { id: GUIDE_HOME_ID, group: 'start', icon: 'home', title: 'Guide home', roles: GUIDE_ROLES, lede: 'Jobs, fixes and topics, in one place.' },
  {
    id: 'getting-around', group: 'start', icon: 'compass', title: 'Getting around', roles: GUIDE_ROLES, minutes: 3,
    lede: 'Find your way in three minutes: who can open the admin panel, what each menu item is for, and the messages you may see at the top.',
    searchWords: 'menu sidebar roles top bar bell switch workspace trial plan limit paused two-factor',
  },
  { id: 'courses', group: 'build', icon: 'book', title: 'Courses and content', roles: ['admin', 'instructor'], minutes: 5, lede: 'Modules, lessons, the 8 content types and how to add each one.', searchWords: 'module lesson video pdf audio image gallery text embed content type upload' },
  { id: 'publishing', group: 'build', icon: 'rocket', title: 'Publishing', roles: ['admin', 'instructor'], minutes: 3, lede: 'Draft, published and archived, and the publish checklist.', searchWords: 'draft publish archive checklist' },
  { id: 'drip', group: 'build', icon: 'lock', title: 'Drip and unlock rules', roles: ['admin', 'instructor'], minutes: 4, lede: 'How lessons open over time or in order.', searchWords: 'drip schedule unlock order sequence' },
  { id: 'quizzes', group: 'build', icon: 'quiz', title: 'Quizzes', roles: ['admin', 'instructor'], minutes: 6, lede: 'Pass mark, attempts, cooldown and what a re-enrolled learner gets.', searchWords: 'pass mark attempts cooldown score question' },
  { id: 'enrolments', group: 'run', icon: 'userplus', title: 'Enrolments', roles: ['admin', 'manager'], minutes: 6, lede: 'Assigning learners, due dates, cancel, re-enrol and access periods.', searchWords: 'enrol assign due date cancel re-enrol expiry reminder validity' },
  { id: 'certificates', group: 'run', icon: 'award', title: 'Certificates', roles: ['admin'], minutes: 5, lede: 'Templates, signatories, issue, re-issue, revoke and verify.', searchWords: 'certificate signatory template revoke reissue verify' },
  { id: 'people', group: 'run', icon: 'users', title: 'People', roles: ['admin', 'manager'], minutes: 5, lede: 'Users, departments, cohorts and invites.', searchWords: 'user invite department cohort deactivate team' },
  { id: 'storage', group: 'safe', icon: 'database', title: 'Storage and deleting', roles: ['admin', 'instructor'], minutes: 4, lede: 'What counts towards storage, how long deleted and replaced content is kept.', searchWords: 'storage delete deleted restore limit' },
  { id: 'glossary', group: 'ref', icon: 'abc', title: 'Glossary', roles: GUIDE_ROLES, lede: brandText('The words used in ElevityHub, each in one line.') },
  { id: 'whats-new', group: 'ref', icon: 'spark', title: "What's new", roles: GUIDE_ROLES, lede: 'New features and fixes, newest first.' },
]);

export const guideTopic = (id: string): GuideTopic | undefined => GUIDE_TOPICS.find((t) => t.id === id);
