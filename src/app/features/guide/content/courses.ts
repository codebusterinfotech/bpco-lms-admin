// src/app/features/guide/content/courses.ts
// OP97 topic b "Courses and content". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Checked in code: courses list (courses.component.*), course builder (course-builder.component.*), lesson
// editor (lesson-editor.component.*), collaborators (course-collaborators.component.html), upload limits
// (LF83 migration 1931000000000), API CourseAccessGuard and publish-validator (cover required), lesson
// is_required default, learner completion rules (learner-runtime.service.ts completionProblem).
// OP164 to OP167 (batch 2): the lesson's Completion switch (Off = complete on opening) replaces the
// old per-type rule switches and the "Completion mode" dropdown (OP147, OP148 closed into them).
// OP188 (batch 5, wording agreed 2026-12-05): collaborators edit content only; Settings, publish and
// archive are for the owner and admins. Left out on purpose: Duplicate and Preview (not built).
import { GuideTopicContent } from '../guide.types';

const BUILDERS = ['admin', 'instructor'] as const;

export const COURSES: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Create the course', text: '`Courses` › [[New course]]: a title, a short description and a {{category}}, then [[Create & open builder]]. It is saved as a {{draft}}; nothing goes live yet.', section: 'create', linkText: 'What it asks for' },
        { title: 'Add a cover', text: 'In **Course basics**, add a cover image. A course cannot be published without one.', section: 'basics', linkText: 'Course basics' },
        { title: 'Add a module', text: '[[Add module]], for example "Introduction".', section: 'modules', linkText: 'Modules and lessons' },
        { title: 'Add lessons', text: 'In the module, pick a content type to add a lesson, then add its video, file or text.', section: 'types', linkText: 'The 8 content types' },
        { title: 'Publish', text: 'Repeat for each module. When you are ready, see ((publishing)).' },
      ],
    },
  ],
  sections: [
    {
      id: 'who',
      title: 'Who can build courses',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'roles',
          items: [
            { role: 'admin', text: 'Sees and edits **every** course.', chips: ['Every course'] },
            { role: 'instructor', text: 'Can create courses. Sees and edits the courses they own and the ones they were added to as a {{collaborator}}.', chips: ['Own courses', 'Shared courses'] },
          ],
        },
        { kind: 'callout', tone: 'note', title: 'The owner', text: 'The person who creates a course is its **owner**. Only an admin can change the owner (course **Settings** › Owner) or the list of collaborators.' },
      ],
    },
    {
      id: 'list',
      title: 'The Courses list',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            '**Tabs:** All, Draft, Published, Archived. Admins also see **Deleted**.',
            '**Filters:** by category, and sort by Newest first, Recently updated, Title A to Z or **Custom order**.',
            '**Custom order:** drag the rows to set the order. In this view a click on a row does not open the course; use the ⋮ menu › [[Edit]].',
            '**Missing cover** in the Storage column means a draft has no cover image yet.',
            "The **Storage** meter at the top shows how much of your plan's storage your courses use.",
          ],
        },
        { kind: 'cards', items: [{ icon: 'book', name: 'Courses', route: '/courses', roles: [...BUILDERS], text: 'Every course you can edit, with its status, structure, storage, owner and last update.' }] },
      ],
    },
    {
      id: 'create',
      title: 'Create a course',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'The [[New course]] box asks for:' },
        {
          kind: 'list',
          items: [
            '**Course title** (required, up to 120 characters).',
            '**Slug** (made from the title): a short name for the course. You can change the {{slug}} until you publish; after that it is fixed.',
            '**Short description** (required, up to 240 characters): shown to learners at the top of the course page.',
            '**Category** (required): you can change it any time.',
          ],
        },
      ],
    },
    {
      id: 'inside',
      title: 'Inside a course',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'The course page has five tabs:' },
        {
          kind: 'list',
          items: [
            '**Content:** modules, lessons and the course basics. This topic.',
            '**Settings:** category, slug, owner, drip and unlock rules, validity, what learners see after access ends, and the certificate. See ((drip)) and ((certificates)).',
            '**Collaborators:** who else can edit this course.',
            '**Enrolments:** who is enrolled. See ((enrolments)).',
            '**Analytics:** how learners are doing in this course.',
          ],
        },
        { kind: 'callout', tone: 'tip', title: 'No Save button', text: 'Changes save on their own. The top of the page shows "Saving…" and then "Saved".' },
      ],
    },
    {
      id: 'basics',
      title: 'Course basics',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            '**Cover image** (required to publish): 16:9 is best, at least 1280 × 720 px, JPG, PNG or WebP. Learners see it cropped, so keep the main subject and any text in the centre.',
            '**Square thumbnail** (optional): 1:1 is best, at least 400 × 400 px, JPG, PNG or WebP. Used in the small square tiles on the learner Home page and on phones. If empty, the cover is cut to a square.',
            '**Title** and **Short description** (required).',
            '**Full description** (optional): shown on the course page learners see. You can make text bold, italic or underlined, and add links.',
          ],
        },
        { kind: 'callout', tone: 'note', title: 'Pictures', text: 'Pictures are made lighter automatically (WebP), so they load fast for learners.' },
      ],
    },
    {
      id: 'modules',
      title: 'Modules and lessons',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'A {{module}} is a section of the course that holds lessons. [[Add module]] asks only for a title.',
            'To add a **lesson**, open a module and pick a content type, or use [[Add lesson]]. Give it a title.',
            '**Reorder:** drag modules, or drag lessons inside the same module, in the curriculum on the left. A lesson cannot be dragged into another module.',
          ],
        },
        { kind: 'h3', text: 'Lesson settings' },
        {
          kind: 'list',
          items: [
            '**Required:** on by default. A course is complete when all its required lessons are done; optional lessons do not count. A change counts for learners at once. A published course keeps at least one required lesson: the last one cannot be made optional or deleted.',
            '**Estimated time:** in minutes. For video and audio it is read from the file.',
          ],
        },
        { kind: 'callout', tone: 'note', title: 'Deleting a module or lesson', text: 'See ((storage)).' },
      ],
    },
    {
      id: 'types',
      title: 'The 8 content types',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'table',
          head: ['Type', 'What you add', 'Done when (Completion switch on, the default)'],
          rows: [
            ['**Video**', 'An MP4, WebM or MOV file. It is processed after upload and plays once ready; you can leave the page while it processes.', 'The learner watches 90%, then presses [[Mark complete]]. You can change the percentage.'],
            ['**PDF**', 'A PDF file. The page count is read from the file; **Preview PDF** opens it.', 'The learner reaches the last page, then it completes by itself. You can set an earlier page. Set to the last page, it follows a longer PDF uploaded later.'],
            ['**Audio**', 'An MP3 or M4A file, with an optional square cover image.', 'The learner listens to 90%, then presses [[Mark complete]]. You can change the percentage.'],
            ['**Text**', 'An article written in the editor. The word count and size show at the bottom.', 'The learner scrolls to the end, then it completes by itself.'],
            ['**Gallery**', 'Up to 50 images (JPG, PNG, WebP or GIF), each with an optional caption. Drag to reorder. Learners see each image in a 4:3 frame and can tap to see all of it.', 'The learner views every image, then presses [[Mark complete]]. You can set a smaller number. Set to all images, it includes images added later.'],
            ['**YouTube**', 'A YouTube link (`youtube.com/watch?v=…` or `youtu.be/…`).', 'The learner watches 90%, then presses [[Mark complete]]. You can change the percentage. Only the seconds really played count; skipping ahead adds nothing. If a learner’s browser blocks YouTube tracking, they cannot complete this lesson until they allow it; turn the Completion switch off if that is a problem.'],
            ['**Link**', 'A web address (http or https only), an optional button label (default "Open resource") and a short description. It opens in a new tab.', 'The learner clicks the link button, then it completes by itself. Opening the lesson page alone is not enough.'],
            ['**Quiz**', 'Questions. See ((quizzes)).', 'The learner passes the quiz. A quiz has no Completion switch.'],
          ],
        },
        {
          kind: 'p',
          text: 'Each lesson except a quiz has a **Completion** switch in its editor. Switched off, the lesson is marked complete as soon as the learner opens it, with nothing to watch, read, view or click. Need a quiz pass before the learner moves on? Add a required quiz lesson after it and set drip to Sequential.',
        },
      ],
    },
    {
      id: 'limits',
      title: 'File size limits',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'The upload box always shows the limit that applies. Today they are: video 2 GB, audio 100 MB, PDF 50 MB, each gallery image 10 MB (up to 20 images in one upload), cover and thumbnail 5 MB, text lesson 5 MB.' },
      ],
    },
    {
      id: 'replace',
      title: 'Replacing a file',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'Upload a new file over the old one. The current file stays until the new one has finished uploading. What happens to the old file: see ((storage)).' },
      ],
    },
    {
      id: 'collaborators',
      title: 'Collaborators',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'A {{collaborator}} can edit the course details, modules, lessons and quizzes, including adding and deleting them. They can see **Settings** but cannot change them, and cannot publish, archive or delete the course.',
            "The owner can edit everything, change **Settings**, publish and archive. Only an admin can change the owner or collaborators, set the certificate's custom title, subtitle or signatory, or delete the course.",
            'Only admins can add or remove collaborators. A collaborator must be an admin or an instructor.',
          ],
        },
      ],
    },
  ],
};
