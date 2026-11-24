// src/app/shared/components/help-dialog/help-dialog.component.ts
import { Component, HostListener, input, model } from '@angular/core';

/**
 * Help pop-up for a complex topic (self-serve help, LF4 / ID84): simple words and an example,
 * opened from a "How it works" link so it never sits on the page. Closes on Esc, the backdrop or X.
 */
@Component({
  selector: 'app-help-dialog',
  template: `
    @if (open()) {
      <div class="hd-backdrop" aria-hidden="true" (click)="open.set(false)"></div>
      <div class="hd" role="dialog" aria-modal="true" [attr.aria-label]="title()">
        <div class="hd__head">
          <div class="hd__title">{{ title() }}</div>
          <button type="button" class="hd__close" aria-label="Close" (click)="open.set(false)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="hd__body"><ng-content /></div>
      </div>
    }
  `,
  styles: [`
    .hd-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,0.55); z-index: 200; }
    .hd { position: fixed; top: 8vh; left: 50%; transform: translateX(-50%); z-index: 201; width: 600px; max-width: calc(100vw - 2rem);
      max-height: 84vh; background: #FFF; border-radius: 12px; box-shadow: 0 24px 48px rgba(15,23,42,0.3); display: flex; flex-direction: column; }
    .hd__head { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.25rem; border-bottom: 1px solid #F1F5F9; }
    .hd__title { font-size: 1rem; font-weight: 700; color: #0F172A; }
    .hd__close { width: 28px; height: 28px; border: none; background: transparent; color: #94A3B8; border-radius: 6px; cursor: pointer; }
    .hd__close:hover { background: #F1F5F9; color: #1E2A4A; }
    .hd__close svg { width: 16px; height: 16px; }
    .hd__body { padding: 1rem 1.25rem 1.25rem; overflow-y: auto; font-size: 0.875rem; line-height: 1.55; color: #334155; }
  `],
})
export class HelpDialogComponent {
  readonly title = input.required<string>();
  /** Two-way: [(open)]="helpOpen". */
  readonly open = model(false);

  @HostListener('document:keydown.escape')
  close(): void { this.open.set(false); }
}
