// src/app/features/guide/content/quizzes.ts
// OP97 topic g "Quizzes". Text approved by the user 2026-11-28 (docs/product/admin-guide.md), written
// after the quiz audit OP160 (batch 40). Checked in code: quiz-editor (questions save by themselves once
// they have text, two options and a right answer; Draft; leave warning; answered question can't be
// deleted, picked option can't be removed; delete asks first; Apply to all), quiz-settings-fields (labels
// and help), API quiz-settings.ts (ten settings, built-in defaults, Quiz defaults for new quizzes only),
// quiz-attempt.service.ts (all-or-nothing, partial credit share per right tick minus one per wrong, never
// below 0; pass mark fixed at attempt start; best score; retake after pass only when allowed; time limit),
// quiz-attempt-limits.ts (extra attempts lift the cooldown), admin-enrolments.service.ts canGiveAttempt
// (active, not passed, attempt limit reached; admins only), publish-validator (quiz_empty,
// quiz_question_no_correct), Settings › General › Quiz defaults (admins), apply-to-course (admin or
// instructor with course access).
import { GuideTopicContent } from '../guide.types';

export const QUIZZES: GuideTopicContent = {
  intro: [
    {
      kind: 'quick',
      steps: [
        { title: 'Add a quiz lesson', text: 'In a {{module}}, add a lesson with the content type **Quiz**.' },
        { title: 'Add questions', text: '**Single choice**, **Multiple choice** or **True / false**. Type the question, the options, and mark the right answer. Each question saves by itself.', section: 'questions', linkText: 'Questions' },
        { title: 'Set the rules', text: 'Open **Quiz configuration** and set the pass mark, attempts and the rest. These save by themselves too.', section: 'configuration', linkText: 'Quiz configuration' },
      ],
    },
  ],
  sections: [
    {
      id: 'questions',
      title: 'Questions',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'list',
          items: [
            '**Single choice:** exactly one right option. **Multiple choice:** tick every right option. **True / false:** the two options are fixed; mark the right one.',
            'A question saves by itself once it has its text, two options and a right answer. Until then it shows **Draft** and what it still needs. If you leave the lesson with an unfinished question, you are asked first.',
            '**Points:** 1 to 100 per question (1 unless you change it). Heavier questions count for more.',
            '**Award partial credit** (multiple choice only): each right tick earns its share of the points and each wrong tick takes one share away, never below 0. Off: all right and nothing wrong, or 0.',
            '**Explanation:** shown in the learner\'s **Review answers** after they submit, only when the right answers are shown to them (see **Show correct answers**).',
            'Drag questions to reorder them. Questions and options are text only (no pictures).',
          ],
        },
      ],
    },
    {
      id: 'configuration',
      title: 'Quiz configuration',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'table',
          head: ['Setting', 'Built-in default', 'What it does'],
          rows: [
            ['**Pass mark**', '70%', 'The score needed to pass, 1 to 100%.'],
            ['**Max attempts**', '0 (unlimited)', 'How many tries a learner gets.'],
            ['**Cooldown between attempts**', '0 (no wait)', 'Hours a learner waits after handing in an attempt before starting the next one.'],
            ['**Time limit**', '0 (no limit)', 'Minutes per attempt.'],
            ['**Questions per screen**', 'One at a time', '**One at a time** with Previous and Next, or **All on one page** with one Submit.'],
            ['**Show correct answers**', 'Always', 'When learners see the right answers in Review answers: **Always**, **Only after passing** or **Never**. They always see their own answers and which ones were right or wrong.'],
            ['**Randomize question order**', 'Off', 'Each attempt shows the questions in a different order. A learner who leaves and comes back sees the same order.'],
            ['**Randomize option order**', 'Off', 'Answer choices are shuffled for each attempt.'],
            ['**Allow retakes after passing**', 'Off', 'On: a learner who passed can take the quiz again to improve their best score, within Max attempts. Off: once passed, the quiz is done.'],
            ['**Show explanations**', 'On', 'Shows each question\'s explanation in Review answers, only when the right answers are shown too (an explanation gives the answer away).'],
          ],
        },
        { kind: 'p', text: 'Learners see these rules in a **Rules and guidelines** box before they start.' },
      ],
    },
    {
      id: 'defaults',
      title: 'Quiz defaults and Apply to all',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'list',
          items: [
            '**Quiz defaults** (admins, `Settings › General`): every **new** quiz starts with these settings. Changing them does not change quizzes that already exist.',
            '**Apply these settings to all quizzes in this course** (at the bottom of Quiz configuration): the other quizzes in the course get this quiz\'s ten settings. Their questions, titles and instructions stay as they are.',
          ],
        },
      ],
    },
    {
      id: 'scoring',
      title: 'How a quiz is scored',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'list',
          items: [
            'A question is right only when the learner picks exactly the right options. It then earns its full points; otherwise 0, unless partial credit is on.',
            'Unanswered questions earn 0.',
            'The score is the points earned out of all the points, as a percentage. The learner passes at or above the pass mark.',
            'The pass mark is fixed when an attempt starts: a change applies to attempts started after it.',
            'The **best score** across attempts is kept.',
            'The quiz lesson completes on the first pass and stays complete. After a pass, **Continue** takes the learner to the next lesson.',
            'With a **time limit**, the timer keeps running once the attempt starts, even if the learner leaves. At 0:00 the answers are handed in as they are.',
            'During a cooldown the learner sees when they can try again; Retake stays greyed until then.',
          ],
        },
      ],
    },
    {
      id: 'extra-attempt',
      title: 'Give one more attempt',
      roles: ['admin'],
      blocks: [
        {
          kind: 'list',
          items: [
            'When a learner has used every attempt without passing, their {{enrolment}} detail shows [[Give one more attempt]] for that quiz.',
            'It adds one attempt for that learner only. They can start it at once, even during a cooldown, and get an in-app notification.',
            'It is not offered once they have passed, or when the quiz has no attempt limit.',
          ],
        },
      ],
    },
    {
      id: 'results',
      title: 'Seeing results',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'list',
          items: [
            '**Course › Analytics tab › Quiz performance:** attempts, pass rate, average score and the most missed question for each quiz. Open a quiz for every attempt.',
            '**A learner\'s enrolment detail › Quiz attempts:** each attempt with its score and result. Open one to see every answer they gave and the right answers.',
          ],
        },
      ],
    },
    {
      id: 'changing',
      title: 'Changing a quiz after learners have started',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'list',
          items: [
            'You can still edit a question\'s text, options and right answer. Attempts already handed in keep the score they got.',
            'A question that learners have answered can\'t be deleted, and an option that learners picked can\'t be removed. Change its text, or mark it as wrong, instead.',
            'Deleting a question nobody has answered asks first and can\'t be undone.',
          ],
        },
      ],
    },
    {
      id: 'know',
      title: 'Things to know',
      roles: ['admin', 'instructor'],
      blocks: [
        {
          kind: 'list',
          items: [
            '**Before publishing:** every quiz needs at least one question, and every question a right answer (see ((publishing))).',
            '**Course completion:** a required quiz must be passed for the course to complete. An optional quiz does not hold it up.',
            '**Re-enrolling** starts a fresh quiz history: earlier attempts and scores do not carry over (see ((enrolments))).',
          ],
        },
      ],
    },
    {
      id: 'fixes',
      title: "Why can't I…?",
      roles: ['admin', 'instructor'],
      blocks: [{ kind: 'fixes', ids: ['quiz-out-of-attempts', 'quiz-cooldown', 'quiz-retake-after-pass', 'quiz-question-delete'] }],
    },
  ],
};
