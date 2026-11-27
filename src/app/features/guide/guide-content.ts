// src/app/features/guide/guide-content.ts
// OP97: written topic bodies by topic id. A topic without an entry here shows "Coming soon".
import { GETTING_AROUND } from './content/getting-around';
import { HOME } from './content/home';
import { GuideTopicContent } from './guide.types';

export const GUIDE_CONTENT: Readonly<Record<string, GuideTopicContent>> = {
  home: HOME,
  'getting-around': GETTING_AROUND,
};
