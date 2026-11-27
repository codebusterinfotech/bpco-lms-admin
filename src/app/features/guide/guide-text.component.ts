// src/app/features/guide/guide-text.component.ts
// OP97: draws guide text markup (see guide-text.ts) as safe elements. Glossary words get a dotted
// underline, show their meaning on hover or keyboard focus, and open the Glossary on click.
// ((topic-id)) is a link to another guide topic (topic b).
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { guideTerm } from './guide-glossary';
import { guideTopic } from './guide-topics';
import { parseGuideText } from './guide-text';
import { GuideText } from './guide.types';

@Component({
  selector: 'app-guide-text',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (t of tokens(); track $index) {@switch (t.kind) {
    @case ('bold') {<b>{{ t.text }}</b>}
    @case ('ui') {<span class="ui">{{ t.text }}</span>}
    @case ('path') {<span class="path">{{ t.text }}</span>}
    @case ('term') {@if (term(t); as g) {<a class="term" [routerLink]="['/guide', 'glossary']" [fragment]="'g-' + g.key" [attr.data-term]="g.key" [attr.aria-label]="(t.text ?? g.title) + ': ' + g.text">{{ t.text ?? g.title.toLowerCase() }}<span class="term__pop" aria-hidden="true"><b>{{ g.title }}</b>{{ g.text }}<small>Glossary · click for more</small></span></a>} @else {<ng-container>{{ t.text ?? t.key }}</ng-container>}}
    @case ('topic') {@if (topic(t); as g) {<a class="tlink" [routerLink]="['/guide', g.id]" [attr.data-topic-link]="g.id">{{ g.title }}</a>} @else {<ng-container>{{ t.id }}</ng-container>}}
    @default {<ng-container>{{ t.text }}</ng-container>}
  }}`,
  styles: [`
    :host { display: contents; }
    .ui {
      display: inline-flex; align-items: center; font-size: 12.5px; font-weight: 600; line-height: 20px; white-space: nowrap;
      color: var(--color-primary); background: #fff; border: 1px solid var(--color-border-strong); border-bottom-width: 2px;
      border-radius: 6px; padding: 0 7px;
    }
    .path { font-size: 12.5px; font-weight: 600; color: #334155; background: var(--color-surface-alt); border-radius: 6px; padding: 1px 7px; white-space: nowrap; }
    .term { position: relative; color: inherit; text-decoration: none; border-bottom: 1.5px dotted #93c5fd; cursor: help; }
    .term:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; border-radius: 2px; }
    .term__pop {
      position: absolute; left: 0; top: calc(100% + 8px); z-index: 30; width: 280px;
      background: var(--color-sidebar); color: #e2e8f0; font-size: 12.5px; font-weight: 400; line-height: 1.5; text-align: left;
      padding: 10px 12px; border-radius: 10px; box-shadow: 0 12px 28px rgba(15, 23, 42, 0.3);
      opacity: 0; visibility: hidden; transition: opacity 0.12s; pointer-events: none;
    }
    .term__pop b { display: block; color: #fff; margin-bottom: 2px; }
    .term__pop small { display: block; color: #93c5fd; margin-top: 6px; }
    .tlink { color: var(--color-accent-hover); font-weight: 600; text-decoration: none; }
    .tlink:hover { text-decoration: underline; }
    .tlink:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; border-radius: 2px; }
    .term:hover .term__pop, .term:focus-visible .term__pop { opacity: 1; visibility: visible; }
  `],
})
export class GuideTextComponent {
  readonly text = input.required<GuideText>();
  readonly tokens = computed(() => parseGuideText(this.text()));

  term(t: { key: string }) {
    return guideTerm(t.key) ?? null;
  }

  /** ((topic-id)): a link to that topic, shown with its title. */
  topic(t: { id: string }) {
    return guideTopic(t.id) ?? null;
  }
}
