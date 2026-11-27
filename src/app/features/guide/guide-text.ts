// src/app/features/guide/guide-text.ts
// OP97: the guide's small text markup, parsed into tokens (never rendered as HTML).
//   **bold**   [[Button label]]   {{term}} or {{term|shown words}}   `Menu › Page`   ((topic-id))
import { guideTopic } from './guide-topics';
import { GuideText } from './guide.types';

export type GuideToken =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'ui'; text: string }
  | { kind: 'path'; text: string }
  | { kind: 'term'; key: string; text: string | null }
  | { kind: 'topic'; id: string };

const MARKUP = /\*\*(.+?)\*\*|\[\[(.+?)\]\]|\{\{([\w-]+)(?:\|(.+?))?\}\}|`(.+?)`|\(\(([\w-]+)\)\)/g;

export function parseGuideText(text: GuideText): GuideToken[] {
  const out: GuideToken[] = [];
  let at = 0;
  for (const m of text.matchAll(MARKUP)) {
    if (m.index! > at) out.push({ kind: 'text', text: text.slice(at, m.index) });
    if (m[1] !== undefined) out.push({ kind: 'bold', text: m[1] });
    else if (m[2] !== undefined) out.push({ kind: 'ui', text: m[2] });
    else if (m[3] !== undefined) out.push({ kind: 'term', key: m[3], text: m[4] ?? null });
    else if (m[5] !== undefined) out.push({ kind: 'path', text: m[5] });
    else out.push({ kind: 'topic', id: m[6] });
    at = m.index! + m[0].length;
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) });
  return out;
}

/** The same text as plain words (for search and for checks), with glossary words in their shown form
 *  and topic links as the topic's title. */
export function plainGuideText(text: GuideText, termTitle: (key: string) => string): string {
  return parseGuideText(text)
    .map((t) => (t.kind === 'term' ? t.text ?? termTitle(t.key).toLowerCase() : t.kind === 'topic' ? guideTopic(t.id)?.title ?? t.id : t.text))
    .join('');
}
