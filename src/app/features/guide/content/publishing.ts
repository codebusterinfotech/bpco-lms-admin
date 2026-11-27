// src/app/features/guide/content/publishing.ts
// OP97 topic c "Publishing". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Checked in code: API publish-validator.service.ts (checklist gates and warnings), courses.service.ts
// publish (drafts only, publishedAt, audit), archive (read-only, loadForMutation), slug_locked; course
// entity drip_mode default 'free'; admin-enrolments.service.ts (only published courses can be assigned);
// learner module has no course-status check (enrolled learners keep archived courses); builder (Publish
// button on drafts, "N to go", Assign learners greyed until published); list and settings Archive.
// Left out on purpose: who may publish (OP149); Archive asks nothing first (OP150).
import { GuideTopicContent } from '../guide.types';

const BUILDERS = ['admin', 'instructor'] as const;

export const PUBLISHING: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Open the checklist', text: 'Open the course and click [[Publish]] (top right). The number beside it, such as "3 to go", is how many things are still missing.', section: 'checklist', linkText: 'The checklist' },
        { title: 'Fix what is red', text: 'Fix each item the checklist shows in red.' },
        { title: 'Publish', text: 'Click [[Publish course]]. The course can now be assigned (see ((enrolments))).', section: 'publish', linkText: 'What changes' },
      ],
    },
  ],
  sections: [
    {
      id: 'states',
      title: 'The three states',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'table',
          head: ['State', 'What learners see', 'Can it be assigned?', 'Can you edit it?'],
          rows: [
            ['**Draft**', 'Nothing.', 'No. [[Assign learners]] is greyed out until you publish.', 'Yes, everything, including the {{slug}}.'],
            ['**Published**', 'The course, once they are enrolled.', 'Yes.', 'Yes. Changes save and reach learners at once. The slug is fixed.'],
            ['**Archived**', 'Enrolled learners keep their access.', 'No.', 'No. It is read-only.'],
          ],
        },
        { kind: 'p', text: 'New courses start as drafts. A {{draft}} can be published or archived; a {{published}} course can be archived. There is no way back from {{archived}}.' },
      ],
    },
    {
      id: 'checklist',
      title: 'The publish checklist',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: '[[Publish]] opens a checklist. Every item must be green before [[Publish course]] works.' },
        {
          kind: 'list',
          items: [
            '**Course basics:** title, short description, cover image, category, owner.',
            '**Curriculum:** at least one {{module}}; every module has lessons; every lesson has its content (a video, a file, text, images or a link). If the course has videos: no video failed to process (open the lesson and replace it).',
            '**Assessments** (only if the course has quizzes): every quiz has questions; every question has a correct answer marked.',
            '**Delivery & certificate:** a {{drip}} mode is set (new courses start on Free). For scheduled drip: the unlock basis is set (see ((drip))). If the certificate is given on passing a quiz: that quiz is chosen (see ((certificates))).',
          ],
        },
        { kind: 'h3', text: "Warnings don't stop you" },
        {
          kind: 'list',
          items: [
            'A video is still processing. It usually finishes within a few minutes.',
            'Your storage is above 95% of your plan.',
            'No estimated duration is set for the course.',
          ],
        },
      ],
    },
    {
      id: 'publish',
      title: 'When you publish',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'The **slug** is fixed for good.',
            'The course can be **assigned**: the [[Assign learners]] button on the Enrolments tab turns on.',
            'The [[Publish]] button goes away; the status shows **Published**.',
            'It is recorded in the Audit log.',
          ],
        },
      ],
    },
    {
      id: 'editing',
      title: 'Editing a published course',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'You can keep editing modules, lessons and settings. There is no separate draft copy: each change saves and learners see it the next time they open the course.' },
        { kind: 'callout', tone: 'note', title: 'Removing lessons learners have started', text: 'See ((storage)).' },
      ],
    },
    {
      id: 'archive',
      title: 'Archiving',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            '**Where:** `Courses` › ⋮ › [[Archive]], or the course **Settings** tab › Danger zone › [[Archive]].',
            '**What happens:** the course becomes read-only and can no longer be assigned. Learners already enrolled keep their access. It still counts towards storage.',
            'Archived courses are listed under the **Archived** tab.',
          ],
        },
        { kind: 'callout', tone: 'warn', title: 'No undo', text: 'An archived course cannot go back to draft or be published again.' },
        { kind: 'callout', tone: 'note', title: 'Archiving is not deleting', text: 'To remove a course for good: see ((storage)).' },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: BUILDERS,
      blocks: [{ kind: 'fixes', ids: ['cant-publish', 'slug-locked', 'archived-read-only'] }],
    },
  ],
};
