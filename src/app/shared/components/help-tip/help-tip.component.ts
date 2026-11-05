// src/app/shared/components/help-tip/help-tip.component.ts
import { Component, HostListener, input, signal } from '@angular/core';

/**
 * Small (?) icon with a short explanation (self-serve help, LF4 / ID84).
 * Opens on hover, keyboard focus or tap (phones); never covers the page until asked.
 */
@Component({
  selector: 'app-help-tip',
  template: `
    <span class="tip" (mouseenter)="open.set(true)" (mouseleave)="open.set(false)">
      <button type="button" class="tip__btn" [attr.aria-label]="'Help: ' + label()" [attr.aria-expanded]="open()"
              (click)="open.set(!open()); $event.stopPropagation()" (focus)="open.set(true)" (blur)="open.set(false)">?</button>
      @if (open()) {
        <span class="tip__bubble" role="tooltip">{{ text() }}</span>
      }
    </span>
  `,
  styles: [`
    :host { display: inline-flex; vertical-align: middle; margin-left: 0.25rem; }
    .tip { position: relative; display: inline-flex; }
    .tip__btn { width: 18px; height: 18px; border-radius: 50%; border: 1px solid #CBD5E1; background: #FFF; color: #64748B;
      font-size: 0.6875rem; font-weight: 700; line-height: 1; cursor: pointer; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
    .tip__btn:hover, .tip__btn:focus-visible { border-color: #2563EB; color: #2563EB; outline: none; }
    .tip__bubble { position: absolute; top: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 50;
      width: max-content; max-width: 280px; background: #0F172A; color: #F8FAFC; font-size: 0.75rem; font-weight: 400;
      line-height: 1.45; padding: 0.5rem 0.625rem; border-radius: 6px; box-shadow: 0 8px 20px rgba(15,23,42,0.2); white-space: normal; text-align: left; }
    @media (max-width: 600px) { .tip__bubble { left: auto; right: -8px; transform: none; max-width: 240px; } }
  `],
})
export class HelpTipComponent {
  /** The explanation shown in the bubble. */
  readonly text = input.required<string>();
  /** What the tip explains, for screen readers ("Help: Date basis"). */
  readonly label = input<string>('');
  readonly open = signal(false);

  @HostListener('document:keydown.escape')
  close(): void { this.open.set(false); }
}
