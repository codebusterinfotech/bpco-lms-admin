// src/app/features/guide/content/reference.ts
// OP97 part 5: the Reference pages. Their words come from guide-glossary.ts and guide-news.ts.
import { GuideTopicContent } from '../guide.types';

export const GLOSSARY: GuideTopicContent = { intro: [{ kind: 'glossary' }], sections: [] };
export const WHATS_NEW: GuideTopicContent = { intro: [{ kind: 'news' }], sections: [] };
