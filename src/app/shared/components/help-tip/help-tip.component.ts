// src/app/shared/components/help-tip/help-tip.component.ts
import { Component, ElementRef, HostListener, afterNextRender, Injector, inject, input, signal, viewChild } from '@angular/core';

/**
 * Small (?) icon with a short explanation (self-serve help, LF4 / ID84).
 * Opens on hover, keyboard focus or tap (phones); never covers the page until asked.
 *
 * The bubble is position: fixed and kept inside the window (user 2026-11-14, LF49 check: near the left
 * edge of the page the centred bubble went under the sidebar). Fixed also escapes cards with overflow hidden.
 * The click never reaches a link or label around the "?" (a "?" inside a dashboard tile opened the tile link).
 */
@Component({
  selector: 'app-help-tip',
  template: `
    <span class="tip" (mouseenter)="show()" (mouseleave)="open.set(false)">
      <button #btn type="button" class="tip__btn" [attr.aria-label]="'Help: ' + label()" [attr.aria-expanded]="open()"
              (click)="show(); $event.stopPropagation(); $event.preventDefault()" (focus)="show()" (blur)="open.set(false)">?</button>
      @if (open()) {
        <span #bubble class="tip__bubble" role="tooltip" [style.top.px]="pos().top" [style.left.px]="pos().left"
              [style.visibility]="pos().ready ? 'visible' : 'hidden'">{{ text() }}</span>
      }
    </span>
  `,
  styles: [`
    :host { display: inline-flex; vertical-align: middle; margin-left: 0.25rem; }
    .tip { position: relative; display: inline-flex; }
    .tip__btn { width: 18px; height: 18px; border-radius: 50%; border: 1px solid #CBD5E1; background: #FFF; color: #64748B;
      font-size: 0.6875rem; font-weight: 700; line-height: 1; cursor: pointer; padding: 0; display: inline-flex; align-items: center; justify-content: center; }
    .tip__btn:hover, .tip__btn:focus-visible { border-color: #2563EB; color: #2563EB; outline: none; }
    .tip__bubble { position: fixed; z-index: 1100;
      width: max-content; max-width: min(280px, calc(100vw - 16px)); background: #0F172A; color: #F8FAFC; font-size: 0.75rem; font-weight: 400;
      line-height: 1.45; padding: 0.5rem 0.625rem; border-radius: 6px; box-shadow: 0 8px 20px rgba(15,23,42,0.2); white-space: normal; text-align: left; }
  `],
})
export class HelpTipComponent {
  /** The explanation shown in the bubble. */
  readonly text = input.required<string>();
  /** What the tip explains, for screen readers ("Help: Date basis"). */
  readonly label = input<string>('');
  readonly open = signal(false);
  protected readonly pos = signal({ top: 0, left: 0, ready: false });

  private readonly btn = viewChild.required<ElementRef<HTMLElement>>('btn');
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');
  private readonly injector = inject(Injector);

  /** Open, then place the bubble once it has its real size: centred under the "?", inside the window. */
  protected show(): void {
    if (this.open()) return;
    this.pos.set({ top: 0, left: 0, ready: false });
    this.open.set(true);
    afterNextRender(() => this.place(), { injector: this.injector });
    // Any scroll (window or an inner panel) closes it: a fixed bubble would not move with the page.
    document.addEventListener('scroll', this.onScroll, { capture: true, once: true, passive: true });
  }

  private readonly onScroll = (): void => this.open.set(false);

  private place(): void {
    const b = this.bubble()?.nativeElement;
    if (!b || !this.open()) return;
    const r = this.btn().nativeElement.getBoundingClientRect();
    const w = b.offsetWidth, h = b.offsetHeight, gap = 6, edge = 8;
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, edge), window.innerWidth - w - edge);
    // Below the "?" when it fits, else above it.
    const below = r.bottom + gap;
    const top = below + h + edge <= window.innerHeight ? below : Math.max(edge, r.top - gap - h);
    this.pos.set({ top, left, ready: true });
  }

  @HostListener('document:keydown.escape')
  close(): void { this.open.set(false); }

  /** A fixed bubble would stay behind when the window changes size, so close it. */
  @HostListener('window:resize')
  onResize(): void { if (this.open()) this.open.set(false); }
}
