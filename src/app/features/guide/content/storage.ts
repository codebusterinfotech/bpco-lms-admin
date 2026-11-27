// src/app/features/guide/content/storage.ts
// OP97 topic f "Storage and deleting". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Keep times checked in code before writing: replaced or removed files 7 days (API common/content-retention.ts
// REPLACED_KEEP_DAYS = 7, cleanup every 15 minutes); deleted content = tenant setting
// bunny_video_delete_after_days, default 30, 1 to 3650 (tenant-migrations.ts, courses.service.ts retentionDays,
// nightly bunny-retention job). Also checked: course-storage.ts (what counts, all statuses, deleted stop
// counting), storage-usage.ts (80% amber, 95% full), workspace-limits (90% banner and email, upload refused
// when full), destructive-impact and lessons/modules services (progress rules, Allow deleting lessons that
// have learner progress), course delete dialog (admins, type delete, I understand), Deleted tab, no restore.
// Left out on purpose: the "restore" wording contradictions and the instructor 30-day text (OP156).
import { GuideTopicContent } from '../guide.types';

const BUILDERS = ['admin', 'instructor'] as const;

export const STORAGE: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'See what you use', text: 'The **Storage** meter on the Courses list, or the storage pill in a course.', section: 'counts', linkText: 'What counts' },
        { title: 'Replace freely', text: 'Replace or remove files freely: the old file is removed after 7 days.', section: 'replace', linkText: 'Replacing a file' },
        { title: 'Delete with care', text: 'Deleting is final for you: there is no restore button.', section: 'delete-course', linkText: 'Deleting a course' },
      ],
    },
  ],
  sections: [
    {
      id: 'counts',
      title: 'What counts towards storage',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'Every course counts, drafts and archived too: its videos, PDFs, audio files, gallery images, pictures in text lessons, the cover and thumbnail.',
            'For a video, the original file you uploaded counts.',
            'A deleted lesson, module or course stops counting at once.',
            '**Courses list:** the Storage meter at the top and a Storage column per course. **In a course:** the storage pill shows this course, the other courses and what is free.',
          ],
        },
      ],
    },
    {
      id: 'low',
      title: 'When storage runs low',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'At 80% the meter turns amber; at 95% it turns red ("Almost full").',
            'At 90% admins see a banner and get one email.',
            'When storage is full, uploads are refused until you upgrade or delete old content.',
          ],
        },
      ],
    },
    {
      id: 'replace',
      title: 'Replacing or removing a file',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'The new file replaces the old one once it has finished uploading. The old file stops counting at once and is removed from storage after **7 days**.',
            'The same goes for a gallery image you remove and a picture you take out of a text lesson.',
          ],
        },
      ],
    },
    {
      id: 'delete-lesson',
      title: 'Deleting a lesson or module',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'In the course builder: [[Delete this lesson]] or [[Delete module]]. The box shows what happens before you confirm. It is recorded in the Audit log.',
            '**A lesson learners have started:** can\'t be deleted unless an admin turns on **Allow deleting lessons that have learner progress** in `Settings › General`. Then the learners\' progress on it is kept but no longer counts, and everyone\'s course progress is worked out again. Learners who have finished all the other required lessons complete the course. Certificates already issued are never affected.',
            '**A module learners have started:** can\'t be deleted. Delete its lessons one by one instead.',
          ],
        },
      ],
    },
    {
      id: 'delete-course',
      title: 'Deleting a course',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            '`Courses` › ⋮ › [[Delete]]. Type delete to confirm. If learners are enrolled, tick **I understand**: they lose access.',
            'The course leaves the list and stops counting towards storage at once.',
            '**Deleted** tab: when each course was deleted and by whom, and when its files will be (or were) removed.',
            'After the keep time, its videos and files are removed from storage for good.',
          ],
        },
        { kind: 'callout', tone: 'warn', title: 'No restore', text: 'You can\'t restore a deleted course yourself. To stop using a course but keep it, archive it instead (see ((publishing))).' },
      ],
    },
    {
      id: 'keep',
      title: 'How long deleted content is kept',
      roles: ['admin'],
      blocks: [
        { kind: 'p', text: '`Settings › General` › **Keep deleted videos for (days)**: 30 days unless you change it, from 1 to 3650. Although the name says videos, it applies to all the files of deleted courses, modules and lessons.' },
        { kind: 'cards', items: [{ icon: 'settings', name: 'General', route: '/settings', roles: ['admin'], text: 'Keep deleted videos for (days), and Allow deleting lessons that have learner progress.' }] },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: BUILDERS,
      blocks: [{ kind: 'fixes', ids: ['lesson-cant-delete', 'upload-refused'] }],
    },
  ],
};
