// src/app/features/guide/guide-news.ts
// OP97 "What's new": changes people can see, newest first. Add an entry when a change goes live.
// Each entry is an id (for search links), a kind and plain words; `link` points into the guide.
import { Injectable, signal } from '@angular/core';
import { GuideText } from './guide.types';

export type GuideNewsKind = 'new' | 'improved' | 'fixed';
export const GUIDE_NEWS_KIND_LABEL: Record<GuideNewsKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' };

export interface GuideNewsItem {
  id: string;
  kind: GuideNewsKind;
  title: string;
  text: GuideText;
  link?: { label: string; topic: string; fragment?: string };
}

export interface GuideRelease {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  items: readonly GuideNewsItem[];
}

export const GUIDE_NEWS: readonly GuideRelease[] = [
  {
    date: '2026-11-27',
    items: [
      { id: 'guide', kind: 'new', title: 'This guide', text: 'Find how the admin panel works without leaving it: common jobs step by step, quick fixes, a glossary, and search with [[Ctrl K]].', link: { label: 'Open the guide home', topic: 'home' } },
      { id: 're-enrol-offered', kind: 'improved', title: 'Re-enrol is offered only when it can work', text: 'An old enrolment whose learner already has a newer active one now says "Already re-enrolled" and links to the current one.', link: { label: "Why can't I re-enrol?", topic: 'home', fragment: 'f-re-enrol-greyed' } },
      { id: 're-enrol-page', kind: 'fixed', title: 'Re-enrol shows the new enrolment at once', text: 'After [[Re-enrol learner]], the enrolment page now shows the new enrolment straight away, without a reload.' },
      { id: 'course-order', kind: 'fixed', title: 'Reordering courses keeps their Updated date', text: 'Saving a new course order no longer marks every course as updated just now, so the Updated column and the "Recently updated" sort stay right.' },
      { id: 'side-menu-scroll', kind: 'fixed', title: 'The side menu scrolls on short screens', text: 'On a short screen the side menu now scrolls, so [[Guide]] and [[Switch to learner]] at its bottom are always in reach.' },
    ],
  },
];

/** Newest release date: the "something new" dot shows until the reader has opened What's new since then. */
export const GUIDE_NEWS_LATEST = GUIDE_NEWS[0]?.date ?? '';
const SEEN_KEY = 'elevity.guide.whatsNewSeen';

/** Remembers, in this browser only, that the reader has seen the latest What's new. */
@Injectable({ providedIn: 'root' })
export class GuideNewsService {
  readonly unread = signal(this.read() !== GUIDE_NEWS_LATEST && !!GUIDE_NEWS_LATEST);

  markSeen(): void {
    try { localStorage.setItem(SEEN_KEY, GUIDE_NEWS_LATEST); } catch { /* private mode: the dot just shows again next time */ }
    this.unread.set(false);
  }

  private read(): string | null {
    try { return localStorage.getItem(SEEN_KEY); } catch { return null; }
  }
}

/** "27 Nov 2026" from "2026-11-27". */
export function guideNewsDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
