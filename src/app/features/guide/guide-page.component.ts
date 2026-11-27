// src/app/features/guide/guide-page.component.ts
// OP97 Admin guide (part 1: page frame). Static guide inside the admin app at /guide and /guide/:topic,
// open to every role that can open the admin panel. Mock: docs/design/op97-admin-guide-ui-pack/mocks/guide.html.
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { GuideIconComponent } from './guide-icon.component';
import { GUIDE_GROUPS, GUIDE_HOME_ID, GUIDE_TOPICS, guideTopic } from './guide-topics';
import { GUIDE_ROLE_LABEL, GUIDE_ROLES, GuideAudience, GuideRole, GuideTopic } from './guide.types';

@Component({
  selector: 'app-guide-page',
  imports: [RouterLink, GuideIconComponent],
  templateUrl: './guide-page.component.html',
  styleUrl: './guide-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuidePageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);
  private host = inject(ElementRef<HTMLElement>);
  private destroyRef = inject(DestroyRef);

  readonly roleLabel = GUIDE_ROLE_LABEL;
  readonly roles = GUIDE_ROLES;
  readonly homeId = GUIDE_HOME_ID;

  readonly topicId = signal(GUIDE_HOME_ID);
  /** "Show for": starts on the person's own role; admins (and people with both roles) start on Everyone. */
  readonly audience = signal<GuideAudience>(this.startAudience());

  readonly topic = computed<GuideTopic>(() => guideTopic(this.topicId()) ?? GUIDE_TOPICS[0]);
  readonly groups = computed(() =>
    GUIDE_GROUPS.map((g) => ({ ...g, topics: GUIDE_TOPICS.filter((t) => t.group === g.id) })),
  );
  readonly groupLabel = computed(() => GUIDE_GROUPS.find((g) => g.id === this.topic().group)?.label ?? '');
  readonly prev = computed(() => GUIDE_TOPICS[GUIDE_TOPICS.indexOf(this.topic()) - 1] ?? null);
  readonly next = computed(() => GUIDE_TOPICS[GUIDE_TOPICS.indexOf(this.topic()) + 1] ?? null);
  /** Home page "Browse topics" cards: every topic but home. */
  readonly browseTopics = GUIDE_TOPICS.filter((t) => t.id !== GUIDE_HOME_ID);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      const id = p.get('topic') ?? GUIDE_HOME_ID;
      if (!guideTopic(id) || (id === GUIDE_HOME_ID && p.has('topic'))) {
        // A wrong or old topic address opens the guide home instead of an empty page.
        void this.router.navigate(['/guide'], { replaceUrl: true });
        return;
      }
      this.topicId.set(id);
      this.scrollToTop();
    });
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
  }

  private startAudience(): GuideAudience {
    if (this.auth.isAdminRole) return 'all';
    const instructor = this.auth.isInstructorRole;
    const manager = this.auth.isManagerRole;
    if (instructor && !manager) return 'instructor';
    if (manager && !instructor) return 'manager';
    return 'all';
  }

  /** The admin layout scrolls its content area, not the window: start each topic at the top. */
  private scrollToTop(): void {
    const scroller = (this.host.nativeElement as HTMLElement).closest('.content');
    if (scroller) scroller.scrollTop = 0;
  }
}
