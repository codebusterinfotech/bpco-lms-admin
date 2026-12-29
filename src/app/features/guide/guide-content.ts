// src/app/features/guide/guide-content.ts
// OP97: written topic bodies by topic id. A topic without an entry here shows "Coming soon".
import { forCertificates } from './guide-certificates';
import { COURSES } from './content/courses';
import { GETTING_AROUND } from './content/getting-around';
import { DRIP } from './content/drip';
import { ENROLMENTS } from './content/enrolments';
import { CERTIFICATES } from './content/certificates';
import { PEOPLE } from './content/people';
import { STORAGE } from './content/storage';
import { HOME } from './content/home';
import { PUBLISHING } from './content/publishing';
import { QUIZZES } from './content/quizzes';
import { GLOSSARY, WHATS_NEW } from './content/reference';
import { GuideTopicContent } from './guide.types';

export const GUIDE_CONTENT: Readonly<Record<string, GuideTopicContent>> = forCertificates({
  home: HOME,
  'getting-around': GETTING_AROUND,
  courses: COURSES,
  publishing: PUBLISHING,
  drip: DRIP,
  quizzes: QUIZZES,
  enrolments: ENROLMENTS,
  certificates: CERTIFICATES,
  people: PEOPLE,
  storage: STORAGE,
  glossary: GLOSSARY,
  'whats-new': WHATS_NEW,
});
