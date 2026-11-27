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
  | 'users' | 'database' | 'abc' | 'spark' | 'clock';

/** A section inside a topic: one "On this page" entry and one copyable link (#id). */
export interface GuideSection {
  id: string;
  title: string;
  roles: readonly GuideRole[];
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
  sections?: readonly GuideSection[];
}
