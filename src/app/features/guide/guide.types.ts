// src/app/features/guide/guide.types.ts
// OP97 Admin guide: the guide is static data that ships with the admin app (no API, no database).
// Source text is reviewed in docs/product/admin-guide.md before it goes into these files.

/** Roles that can open the admin panel; each piece of the guide says which of them it is for. */
export type GuideRole = 'admin' | 'instructor' | 'manager';
export const GUIDE_ROLES: readonly GuideRole[] = ['admin', 'instructor', 'manager'];
export const GUIDE_ROLE_LABEL: Record<GuideRole, string> = { admin: 'Admin', instructor: 'Instructor', manager: 'Manager' };

/** "Show for" switch: everyone, or one role. */
export type GuideAudience = 'all' | GuideRole;

/** Groups of the left topic menu, in order. */
export type GuideGroupId = 'start' | 'build' | 'run' | 'safe' | 'ref';
export interface GuideGroup {
  id: GuideGroupId;
  label: string;
}

/** Icon names drawn by GuideIconComponent. */
export type GuideIconName =
  | 'guide' | 'home' | 'compass' | 'book' | 'rocket' | 'lock' | 'quiz' | 'userplus' | 'award'
  | 'users' | 'database' | 'abc' | 'spark' | 'clock'
  | 'dash' | 'building' | 'layers' | 'team' | 'tag' | 'chart' | 'list' | 'settings' | 'bell'
  | 'shield' | 'swap' | 'link' | 'arrow' | 'tip' | 'info' | 'warn' | 'pause' | 'search';

/**
 * Guide text with a small safe markup (rendered by GuideTextComponent, never as HTML):
 * **bold**, [[Button label]] for a button chip, {{term}} or {{term|shown words}} for a glossary word,
 * `Menu › Page` for a menu path, and ((topic-id)) for a link to another guide topic, shown with its title.
 */
export type GuideText = string;

export type GuideBlock =
  /** Numbered "quick start" boxes at the top of a topic; `section` links to a section of the same topic. */
  | { kind: 'quick'; steps: readonly { title: string; text: GuideText; section?: string; linkText?: string }[] }
  | { kind: 'p'; text: GuideText }
  | { kind: 'h3'; text: string }
  /** A bullet list (topic b). */
  | { kind: 'list'; items: readonly GuideText[] }
  /** A small table: column headings and rows of text cells (topic b, the 8 content types). */
  | { kind: 'table'; head: readonly string[]; rows: readonly (readonly GuideText[])[] }
  | { kind: 'callout'; tone: 'tip' | 'note' | 'warn'; title: string; text: GuideText }
  /** One card per role: what that role can do and which menu items it sees. */
  | { kind: 'roles'; items: readonly { role: GuideRole; text: GuideText; chips: readonly string[] }[] }
  /** Menu cards: icon, name, text, who sees it, and an "Open" link into the app. The optional title
   *  is a small heading shown only while at least one card is visible for the "Show for" choice. */
  | { kind: 'cards'; title?: string; items: readonly GuideCard[] }
  /** The annotated top bar picture with numbered pins. */
  | { kind: 'topbar'; pins: readonly { title: string; text: GuideText }[] }
  /** Previews of the messages at the top of the admin pages, each with what to do. */
  | { kind: 'banners'; items: readonly { tone: 'info' | 'due' | 'stop' | 'lock'; banner: GuideText; link?: string; whatLabel: string; what: GuideText }[] }
  /** All "How do I…?" recipes (guide-recipes.ts), as cards that open into steps. */
  | { kind: 'recipes' }
  /** "Why can't I…?" fixes by id (guide-fixes.ts); `showTopic` names the topic each one belongs to. */
  | { kind: 'fixes'; ids: readonly string[]; showTopic?: boolean }
  /** Cards for every topic but the home page. */
  | { kind: 'topics' }
  /** Every glossary word (guide-glossary.ts) with an A to Z bar. */
  | { kind: 'glossary' }
  /** Every What's new entry (guide-news.ts), newest first. */
  | { kind: 'news' };

/** A "How do I…?" recipe: a common job in numbered steps, each naming the exact button. */
export interface GuideRecipe {
  id: string;
  icon: GuideIconName;
  title: string;
  summary: string;
  roles: readonly GuideRole[];
  minutes: number;
  steps: readonly { text: GuideText; open?: { label: string; route: string } }[];
  /** What happens at the end (green line). */
  done: GuideText;
  /** Recipe to do next, if any. */
  next?: string;
}

/** A "Why can't I…?" fix: what people see, the real reason, and what to do. */
export interface GuideFix {
  id: string;
  question: string;
  why: GuideText;
  fix: GuideText;
  roles: readonly GuideRole[];
  /** Topic it belongs to. */
  topic: string;
}

export interface GuideCard {
  icon: GuideIconName;
  name: string;
  text: GuideText;
  /** Who sees this menu item; the role pills show only when not everyone does. */
  roles: readonly GuideRole[];
  /** Admin app route the "Open" link goes to; shown only when the reader may open that page. */
  route: string;
}

/** A section inside a topic: one "On this page" entry and one copyable link (#id). */
export interface GuideSection {
  id: string;
  title: string;
  roles: readonly GuideRole[];
  blocks: readonly GuideBlock[];
}

/** The written body of a topic. */
export interface GuideTopicContent {
  intro?: readonly GuideBlock[];
  sections: readonly GuideSection[];
}

/** One glossary word: hover meaning in the text, and an entry on the Glossary page. */
export interface GuideTerm {
  key: string;
  title: string;
  text: string;
  /** Topic id with more about it. */
  see: string;
}

/** A topic: one page of the guide, at /guide/:id (the home page is id "home" at /guide). */
export interface GuideTopic {
  id: string;
  group: GuideGroupId;
  icon: GuideIconName;
  title: string;
  /** One or two sentences under the title; also shown on the home page topic cards. */
  lede: string;
  roles: readonly GuideRole[];
  /** Reading time in minutes, shown once the topic is written. */
  minutes?: number;
  /** Not written yet: "Soon" in the menu and a "Coming soon" box on the page. */
  soon?: boolean;
  /** Extra words for search (part 4), for topics not written yet. */
  searchWords?: string;
}
