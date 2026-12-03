// src/app/features/guide/content/drip.ts
// OP97 topic d "Drip and unlock rules". Text approved by the user 2026-11-28 (docs/product/admin-guide.md).
// Checked in code: API enrolments/drip.service.ts (sequential gates on required lessons only; scheduled
// dates only at the chosen granularity and basis; offset from the enrolment moment; scheduled+sequential
// takes the order rule of its granularity), course-settings (drip modes, help texts), unlock-field
// (0 to 3650 days, empty opens straight away, fixed date = start of that day), course-builder
// (Unlocks field only in scheduled modes), learner lock wording (curriculum-tree, locked-viewer).
// OP170 (DEC-218 Q5): completed lessons never lock again after a rule change; Settings asks first on a
// published course with learners (drip mode, unlock granularity, date basis).
import { GuideTopicContent } from '../guide.types';

const BUILDERS = ['admin', 'instructor'] as const;

export const DRIP: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Pick a mode', text: 'Open the course › **Settings** tab › Delivery & drip › **Drip mode**, and pick one.', section: 'modes', linkText: 'The five modes' },
        { title: 'For scheduled modes', text: 'Choose **Unlock granularity** (per module or per lesson) and **Date basis** (days after enrolment or a fixed date).', section: 'scheduled', linkText: 'Days or a date' },
        { title: 'Set the days', text: 'In the **Content** tab, set **Unlocks** on each module or lesson.' },
      ],
    },
  ],
  sections: [
    {
      id: 'modes',
      title: 'The five drip modes',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'table',
          head: ['Mode', 'When a lesson opens'],
          rows: [
            ['**Free** (new courses start here)', 'Every lesson is open from day one, in any order.'],
            ['**Sequential by lesson**', 'When the learner has completed the required lessons before it.'],
            ['**Sequential by module**', 'All lessons in a module open together, in any order. The next module opens when the required lessons of the modules before it are complete.'],
            ['**Scheduled**', 'On the day you set for its module or lesson. Order does not matter.'],
            ['**Scheduled + sequential**', 'Both rules: its day has come **and** the items before it are complete. Per module, modules go in order; per lesson, lessons go in order.'],
          ],
        },
        { kind: 'callout', tone: 'tip', title: 'Optional lessons', text: 'Optional lessons never block anything.' },
      ],
    },
    {
      id: 'scheduled',
      title: 'Scheduled modes: days or a date',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            '**Unlock granularity:** **Per module** sets one unlock on each {{module}}, and all its lessons open together. **Per lesson** sets it on each lesson.',
            '**Date basis:** **Days after enrolment** gives each learner their own timeline from the moment they were enrolled. **Fixed date** opens it for everyone on the same calendar day, good for a batch that starts together.',
            '**Where:** in the **Content** tab, the **Unlocks** field is on the module page (per module) or in **Lesson settings** (per lesson). It shows only in the two scheduled modes.',
            '**Days:** a whole number from 0 to 3650. Empty or 0 opens it straight away (still in order if the course is sequential).',
            '**Fixed date:** it opens from the start of that day. A date that has already passed means it is open now.',
            'Only the granularity and basis you chose count. Days or dates saved under another choice are kept but ignored, and count again if you switch back.',
          ],
        },
      ],
    },
    {
      id: 'example',
      title: 'Example',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'A 3-module safety course, **Scheduled**, per module, days after enrolment: Module 1 empty, Module 2 = 7, Module 3 = 14. Asha is enrolled on 1 March. Module 1 opens at once, Module 2 on 8 March, Module 3 on 15 March.' },
        { kind: 'p', text: 'With **Scheduled + sequential**, Module 3 also waits until she completes the required lessons of Modules 1 and 2.' },
      ],
    },
    {
      id: 'learners',
      title: 'What learners see',
      roles: BUILDERS,
      blocks: [
        {
          kind: 'list',
          items: [
            'In their lesson list, a locked lesson shows **Complete prior lesson** or **Unlocks** with its date.',
            'Opening it says what to do, for example: Complete "Fire exits" to unlock this lesson, or the date and time it opens.',
          ],
        },
      ],
    },
    {
      id: 'changing',
      title: 'Changing the rules later',
      roles: BUILDERS,
      blocks: [
        { kind: 'p', text: 'You can change the drip mode and the unlock days or dates on a published course. The new rules apply at once to everyone enrolled.' },
        { kind: 'p', text: 'A lesson a learner has already completed stays open: it never locks again. Their unfinished lessons follow the new rules. On a published course with learners, Settings asks you to confirm before it changes the drip mode, unlock granularity or date basis.' },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: BUILDERS,
      blocks: [{ kind: 'fixes', ids: ['unlocks-missing', 'lesson-locked'] }],
    },
  ],
};
