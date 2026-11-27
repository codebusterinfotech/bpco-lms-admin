// src/app/features/guide/guide-blocks.component.ts
// OP97: draws a list of guide content blocks (see GuideBlock in guide.types.ts).
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { guideFix } from './guide-fixes';
import { GUIDE_TERMS } from './guide-glossary';
import { GUIDE_NEWS, GUIDE_NEWS_KIND_LABEL, guideNewsDate } from './guide-news';
import { GuideIconComponent } from './guide-icon.component';
import { GUIDE_RECIPES, guideRecipe } from './guide-recipes';
import { GuideTextComponent } from './guide-text.component';
import { GUIDE_HOME_ID, GUIDE_TOPICS, guideTopic } from './guide-topics';
import { GUIDE_ROLE_LABEL, GUIDE_ROLES, GuideAudience, GuideBlock, GuideCard, GuideFix, GuideRole, GuideTopic } from './guide.types';

@Component({
  selector: 'app-guide-blocks',
  imports: [RouterLink, GuideIconComponent, GuideTextComponent],
  templateUrl: './guide-blocks.component.html',
  styleUrl: './guide-blocks.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideBlocksComponent {
  private auth = inject(AuthService);
  private host = inject(ElementRef<HTMLElement>);

  readonly blocks = input.required<readonly GuideBlock[]>();
  readonly audience = input<GuideAudience>('all');
  /** The address #fragment: "r-<recipe>" opens that recipe, "f-<fix>" opens that fix. */
  readonly focus = input<string | null>(null);
  /** Sections hidden by "Show for"; quick-start steps that link to one are left out. */
  readonly hiddenSections = input<readonly string[]>([]);

  readonly roleLabel = GUIDE_ROLE_LABEL;
  readonly recipes = GUIDE_RECIPES;
  readonly topicCards = GUIDE_TOPICS.filter((t) => t.id !== GUIDE_HOME_ID);
  readonly terms = [...GUIDE_TERMS].sort((a, b) => a.title.localeCompare(b.title));
  /** A to Z bar: letters with at least one word are buttons; the rest are greyed out. */
  readonly letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => ({ l, has: this.terms.some((t) => t.title[0].toUpperCase() === l) }));
  readonly news = GUIDE_NEWS;
  readonly kindLabel = GUIDE_NEWS_KIND_LABEL;
  readonly newsDate = guideNewsDate;

  /** One recipe open at a time; follows the address, then the reader's clicks. */
  readonly openRecipe = linkedSignal(() => {
    const f = this.focus();
    return f?.startsWith('r-') ? f.slice(2) : null;
  });

  visible(roles: readonly GuideRole[]): boolean {
    const a = this.audience();
    return a === 'all' || roles.includes(a);
  }

  /** Quick-start steps for the reader: a step that links to a hidden section is left out. */
  quickSteps<T extends { section?: string }>(steps: readonly T[]): T[] {
    const hidden = this.hiddenSections();
    return steps.filter((s) => !s.section || !hidden.includes(s.section));
  }

  anyVisible(items: readonly { roles: readonly GuideRole[] }[]): boolean {
    return items.some((i) => this.visible(i.roles));
  }

  /** Role pills only when not everyone sees the item. */
  limited(roles: readonly GuideRole[]): boolean {
    return roles.length < GUIDE_ROLES.length;
  }

  /** "Open" only when the reader's own roles may open that page (admins may open all). */
  canOpen(card: Pick<GuideCard, 'roles'>): boolean {
    if (this.auth.isAdminRole) return true;
    return card.roles.some((r) => (r === 'instructor' && this.auth.isInstructorRole) || (r === 'manager' && this.auth.isManagerRole));
  }

  fixes(ids: readonly string[]): GuideFix[] {
    return ids.map((id) => guideFix(id)).filter((f): f is GuideFix => !!f && this.visible(f.roles));
  }

  topicTitle(id: string): string {
    return guideTopic(id)?.title ?? '';
  }

  recipeTitle(id: string): string {
    return guideRecipe(id)?.title ?? '';
  }

  recipeRoles(id: string): readonly GuideRole[] {
    return guideRecipe(id)?.roles ?? [];
  }

  topicLink(t: GuideTopic): string[] {
    return ['/guide', t.id];
  }

  /** Router link to a topic id (home is /guide). */
  topicPath(id: string): string[] {
    return id === GUIDE_HOME_ID ? ['/guide'] : ['/guide', id];
  }

  /** A to Z: bring the first word with that letter into view and highlight it briefly. */
  goToLetter(letter: string): void {
    const el = (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-letter="${letter}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
  }

  toggleRecipe(id: string): void {
    this.openRecipe.update((open) => (open === id ? null : id));
  }

  /** "Next" at the end of a recipe: open that recipe and bring it into view. */
  goToRecipe(id: string): void {
    this.openRecipe.set(id);
    requestAnimationFrame(() =>
      (this.host.nativeElement as HTMLElement).querySelector(`[data-recipe="${id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    );
  }
}
