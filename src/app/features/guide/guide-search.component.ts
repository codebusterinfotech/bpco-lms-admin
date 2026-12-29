// src/app/features/guide/guide-search.component.ts
// OP97 part 4: the guide's search box. Results appear as you type, grouped by kind, with the matching
// words marked. Ctrl K (or Cmd K) and "/" jump to the box; arrows move, Enter opens, Esc closes.
import { certificatesShown } from '../../core/tenant/certificates';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { GuideIconComponent } from './guide-icon.component';
import { GUIDE_HIT_GROUPS, GuideHit, buildGuideIndex, searchGuide } from './guide-search';
import { GuideAudience, GuideRole } from './guide.types';

const INDEX = buildGuideIndex();

@Component({
  selector: 'app-guide-search',
  imports: [GuideIconComponent],
  templateUrl: './guide-search.component.html',
  styleUrl: './guide-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideSearchComponent {
  private host = inject(ElementRef<HTMLElement>);
  private box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  readonly audience = input<GuideAudience>('all');
  /** A result was chosen: the page opens it. */
  readonly opened = output<GuideHit>();
  /** "Search everyone's parts" while one role is shown. */
  readonly showAll = output<void>();

  readonly query = signal('');
  readonly open = signal(false);
  readonly active = signal(0);
  readonly suggestions = ['assign', 'greyed out', 'cohort', ...(certificatesShown() ? ['certificate'] : [])];

  readonly hits = computed(() => {
    const a = this.audience();
    const visible = (roles: readonly GuideRole[]) => a === 'all' || roles.includes(a);
    return searchGuide(INDEX, this.query(), visible);
  });
  /** Results in group order; the flat order is the arrow-key order. */
  readonly groups = computed(() => {
    const hits = this.hits();
    let n = 0;
    return GUIDE_HIT_GROUPS.map((g) => ({ ...g, hits: hits.filter((h) => h.kind === g.kind) }))
      .filter((g) => g.hits.length)
      .map((g) => ({ ...g, hits: g.hits.map((h) => ({ hit: h, n: n++ })) }));
  });
  readonly flat = computed(() => this.groups().flatMap((g) => g.hits.map((x) => x.hit)));
  readonly showPanel = computed(() => this.open() && this.query().trim().length > 0);

  onInput(value: string): void {
    this.query.set(value);
    this.active.set(0);
    this.open.set(true);
  }

  onKey(e: KeyboardEvent): void {
    const count = this.flat().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!count) return;
      this.open.set(true);
      this.active.update((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + count) % count);
      requestAnimationFrame(() => this.optionEl(this.active())?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Enter') {
      const hit = this.flat()[this.active()];
      if (hit) { e.preventDefault(); this.choose(hit); }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (this.query()) { this.query.set(''); } else { this.box().nativeElement.blur(); }
      this.open.set(false);
    }
  }

  choose(hit: GuideHit): void {
    this.open.set(false);
    this.query.set('');
    this.box().nativeElement.blur();
    this.opened.emit(hit);
  }

  trySuggestion(word: string): void {
    this.query.set(word);
    this.active.set(0);
    this.open.set(true);
    this.box().nativeElement.focus();
  }

  searchEveryone(): void {
    this.showAll.emit();
    this.box().nativeElement.focus();
  }

  optionId(n: number): string {
    return `guide-hit-${n}`;
  }

  /** Ctrl K / Cmd K anywhere on the guide, or "/" when not typing in a field, jumps to the search box. */
  @HostListener('document:keydown', ['$event'])
  onDocumentKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    const typing = !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) {
      e.preventDefault();
      this.box().nativeElement.focus();
      this.box().nativeElement.select();
      this.open.set(true);
    }
  }

  /** A click outside the search closes the results. */
  @HostListener('document:pointerdown', ['$event'])
  onDocumentPointer(e: PointerEvent): void {
    if (!(this.host.nativeElement as HTMLElement).contains(e.target as Node)) this.open.set(false);
  }

  private optionEl(n: number): HTMLElement | null {
    return (this.host.nativeElement as HTMLElement).querySelector(`#${this.optionId(n)}`);
  }
}
