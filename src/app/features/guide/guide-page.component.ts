// src/app/features/guide/guide-page.component.ts
// OP97 Admin guide. Static guide inside the admin app at /guide and /guide/:topic(#section), open to every
// role that can open the admin panel. Mock: docs/design/op97-admin-guide-ui-pack/mocks/guide.html.
// Part 1: page frame. Part 2: written topics (content blocks), copy link, "On this page" with scroll spy.
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../core/auth/auth.service';
import { GuideBlocksComponent } from './guide-blocks.component';
import { GUIDE_CONTENT } from './guide-content';
import { GuideIconComponent } from './guide-icon.component';
import { GuideNewsService } from './guide-news';
import { GuideHit } from './guide-search';
import { GuideSearchComponent } from './guide-search.component';
import { GUIDE_GROUPS, GUIDE_HOME_ID, GUIDE_TOPICS, guideTopic } from './guide-topics';
import { displayName } from '../../core/brand/brand';
import { GUIDE_ROLE_LABEL, GUIDE_ROLES, GuideAudience, GuideRole, GuideSection, GuideTopic } from './guide.types';

/**
 * Copy text. The clipboard API exists only on secure pages (https or localhost); on a plain-http
 * address (for example a local *.localtest.me workspace) copy through a hidden text box instead.
 */
async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back below */ }
  }
  const box = document.createElement('textarea');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
  document.body.appendChild(box);
  box.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

/** DOM id of a section (prefixed so it never clashes with ids elsewhere in the app). */
export const guideSectionDomId = (id: string) => `guide-${id}`;

@Component({
  selector: 'app-guide-page',
  imports: [RouterLink, GuideIconComponent, GuideBlocksComponent, GuideSearchComponent],
  templateUrl: './guide-page.component.html',
  styleUrl: './guide-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuidePageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  /** SW4: the name in the Guide header, the client's when one is set. */
  protected readonly appName = displayName();
  private router = inject(Router);
  private auth = inject(AuthService);
  private toast = inject(MessageService);
  private host = inject(ElementRef<HTMLElement>);
  private injector = inject(Injector);
  private destroyRef = inject(DestroyRef);
  /** Blue dot on What's new until it is opened. */
  readonly news = inject(GuideNewsService);

  readonly roleLabel = GUIDE_ROLE_LABEL;
  readonly roles = GUIDE_ROLES;
  readonly homeId = GUIDE_HOME_ID;
  readonly domId = guideSectionDomId;

  readonly topicId = signal(GUIDE_HOME_ID);
  /** "Show for": starts on the person's own role; admins (and people with both roles) start on Everyone. */
  readonly audience = signal<GuideAudience>(this.startAudience());
  readonly audienceLabel = computed(() => {
    const a = this.audience();
    return a === 'all' ? 'Everyone' : GUIDE_ROLE_LABEL[a];
  });
  /** Section shown as current in "On this page" (scroll spy). */
  readonly activeSection = signal<string | null>(null);

  readonly topic = computed<GuideTopic>(() => guideTopic(this.topicId()) ?? GUIDE_TOPICS[0]);
  readonly content = computed(() => GUIDE_CONTENT[this.topic().id] ?? null);
  readonly visibleSections = computed<GuideSection[]>(() => (this.content()?.sections ?? []).filter((s) => this.visible(s.roles)));
  /** Sections hidden by "Show for": quick-start steps that link to one are left out (topic i, manager view). */
  readonly hiddenSectionIds = computed<string[]>(() => (this.content()?.sections ?? []).filter((s) => !this.visible(s.roles)).map((s) => s.id));
  readonly groups = computed(() =>
    GUIDE_GROUPS.map((g) => ({ ...g, topics: GUIDE_TOPICS.filter((t) => t.group === g.id) })),
  );
  readonly groupLabel = computed(() => GUIDE_GROUPS.find((g) => g.id === this.topic().group)?.label ?? '');
  readonly prev = computed(() => GUIDE_TOPICS[GUIDE_TOPICS.indexOf(this.topic()) - 1] ?? null);
  readonly next = computed(() => GUIDE_TOPICS[GUIDE_TOPICS.indexOf(this.topic()) + 1] ?? null);
  /** The address #fragment: a section, or "r-<recipe>" / "f-<fix>" (opened by the blocks). */
  readonly focus = signal<string | null>(null);

  private fragment: string | null = null;
  private scroller: HTMLElement | null = null;

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      const id = p.get('topic') ?? GUIDE_HOME_ID;
      if (!guideTopic(id) || (id === GUIDE_HOME_ID && p.has('topic'))) {
        // A wrong or old topic address opens the guide home instead of an empty page.
        void this.router.navigate(['/guide'], { replaceUrl: true });
        return;
      }
      const changed = id !== this.topicId();
      this.topicId.set(id);
      if (id === 'whats-new') this.news.markSeen();
      if (changed || !this.fragment) this.afterRender(() => (this.fragment ? this.scrollToSection(this.fragment) : this.scrollToTop()));
    });
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((f) => {
      this.fragment = f;
      this.focus.set(f);
      if (f) this.afterRender(() => this.scrollToSection(f));
    });

    // "On this page" follows the scrolling of the admin layout's content area.
    this.scroller = (this.host.nativeElement as HTMLElement).closest('.content');
    const onScroll = () => this.spy();
    this.scroller?.addEventListener('scroll', onScroll, { passive: true });
    this.destroyRef.onDestroy(() => this.scroller?.removeEventListener('scroll', onScroll));
  }

  /** Router link of a topic: home is /guide, the rest /guide/:id. */
  link(t: GuideTopic): string[] {
    return t.id === GUIDE_HOME_ID ? ['/guide'] : ['/guide', t.id];
  }

  visible(roles: readonly GuideRole[]): boolean {
    const a = this.audience();
    return a === 'all' || roles.includes(a);
  }

  setAudience(a: GuideAudience): void {
    this.audience.set(a);
    this.afterRender(() => this.spy());
  }

  /** A search result: open its topic at the section, recipe or fix, even when the address is already there. */
  openFromSearch(hit: GuideHit): void {
    const path = hit.topic === GUIDE_HOME_ID ? ['/guide'] : ['/guide', hit.topic];
    this.focus.set(null);
    void this.router.navigate(path, { fragment: hit.fragment ?? undefined }).then(() => {
      this.focus.set(hit.fragment);
      this.afterRender(() => (hit.fragment ? this.scrollToSection(hit.fragment) : this.scrollToTop()));
    });
  }

  /** "On this page" click: scroll even when the address already has this #section. */
  goSection(id: string): void {
    this.afterRender(() => this.scrollToSection(id));
  }

  /** Copy a direct link to a section, for example …/admin/guide/getting-around#menu. */
  async copyLink(section: GuideSection): Promise<void> {
    const path = this.router.serializeUrl(this.router.createUrlTree(['/guide', this.topic().id], { fragment: section.id }));
    const url = new URL(path.replace(/^\//, ''), document.baseURI).href;
    if (await copyText(url)) {
      this.toast.add({ severity: 'success', summary: 'Link copied', detail: `"${section.title}" section`, life: 2500 });
    } else {
      this.toast.add({ severity: 'warn', summary: 'Could not copy', detail: url, life: 8000 });
    }
  }

  private startAudience(): GuideAudience {
    if (this.auth.isAdminRole) return 'all';
    const instructor = this.auth.isInstructorRole;
    const manager = this.auth.isManagerRole;
    if (instructor && !manager) return 'instructor';
    if (manager && !instructor) return 'manager';
    return 'all';
  }

  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }

  /** The admin layout scrolls its content area, not the window. */
  private scrollToTop(): void {
    if (this.scroller) this.scroller.scrollTop = 0;
    this.spy();
  }

  private scrollToSection(id: string): void {
    const el = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${guideSectionDomId(id)}`);
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
    el.classList.remove('is-flash');
    void el.offsetWidth; // restart the highlight
    el.classList.add('is-flash');
    this.activeSection.set(id);
  }

  /** Current section: the last one whose heading has passed near the top of the content area. */
  private spy(): void {
    const sections = this.visibleSections();
    if (!sections.length || !this.scroller) { this.activeSection.set(null); return; }
    const top = this.scroller.getBoundingClientRect().top + 120;
    let current = sections[0].id;
    for (const s of sections) {
      const el = (this.host.nativeElement as HTMLElement).querySelector(`#${guideSectionDomId(s.id)}`);
      if (el && el.getBoundingClientRect().top <= top) current = s.id;
    }
    // At the very bottom, the last section is the current one even if its heading is low.
    if (this.scroller.scrollTop + this.scroller.clientHeight >= this.scroller.scrollHeight - 4) current = sections[sections.length - 1].id;
    this.activeSection.set(current);
  }
}
