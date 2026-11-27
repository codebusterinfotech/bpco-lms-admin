// src/app/features/guide/content/home.ts
// OP97 Guide home (user-approved mock, 2026-11-27): jobs first, then fixes, then every topic.
import { GUIDE_HOME_FIXES } from '../guide-fixes';
import { GUIDE_ROLES, GuideTopicContent } from '../guide.types';

export const HOME: GuideTopicContent = {
  sections: [
    {
      id: 'how',
      title: 'How do I…?',
      roles: GUIDE_ROLES,
      blocks: [
        { kind: 'p', text: 'Short recipes for the jobs people do most. Each step names the exact button.' },
        { kind: 'recipes' },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: GUIDE_ROLES,
      blocks: [
        { kind: 'p', text: 'Something greyed out or not working? The usual reasons, and what to do.' },
        { kind: 'fixes', ids: GUIDE_HOME_FIXES, showTopic: true },
      ],
    },
    {
      id: 'topics',
      title: 'Browse topics',
      roles: GUIDE_ROLES,
      blocks: [{ kind: 'topics' }],
    },
  ],
};
