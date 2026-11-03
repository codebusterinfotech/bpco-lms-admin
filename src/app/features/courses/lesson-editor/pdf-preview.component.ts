// src/app/features/courses/lesson-editor/pdf-preview.component.ts
import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild, viewChildren } from '@angular/core';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

type Pdfjs = Awaited<typeof import('pdfjs-dist')>;

const BASE_WIDTH = 720;
const ZOOM_MIN = 50;
const ZOOM_MAX = 200;
const ZOOM_STEP = 25;
const DPR_CAP = 2;
const FALLBACK_ASPECT = 1.414; // A4 portrait, until page 1 is measured
/** A link that fails again within this time is not renewed again (DEC-76). */
const RENEW_GAP_MS = 60_000;

/**
 * Admin PDF preview window (LF31, DEC-77): the lesson's PDF inside the app, all pages
 * scrolling, with zoom and fit-to-width. No download and no right-click menu: lesson files
 * are shown only through the app. The file comes from a signed CDN link (SEC61), or the
 * authed same-origin media API without the CDN (then the cookie goes along). A link that
 * runs out while the window is open is renewed quietly, on the same page (DEC-76).
 * Pages paint as they scroll into view, so a large PDF does not paint all at once.
 */
@Component({
  selector: 'app-pdf-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <div class="pv" role="dialog" aria-modal="true" [attr.aria-label]="'Preview of ' + name()" (contextmenu)="$event.preventDefault()">
      <div class="pv-bar">
        <span class="pv-name" [title]="name()">{{ name() }}</span>
        @if (pages() > 0) {
          <span class="pv-page" aria-live="polite">Page {{ page() }} of {{ pages() }}</span>
        }
        <span class="pv-spacer"></span>
        <button type="button" class="pv-btn" (click)="zoomBy(-1)" [disabled]="!fit() && zoom() <= zoomMin" aria-label="Zoom out">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="20.5" y1="20.5" x2="16" y2="16" /><line x1="8" y1="11" x2="14" y2="11" /></svg>
        </button>
        <span class="pv-zoom">{{ fit() ? 'Fit' : zoom() + '%' }}</span>
        <button type="button" class="pv-btn" (click)="zoomBy(1)" [disabled]="!fit() && zoom() >= zoomMax" aria-label="Zoom in">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><line x1="20.5" y1="20.5" x2="16" y2="16" /><line x1="8" y1="11" x2="14" y2="11" /><line x1="11" y1="8" x2="11" y2="14" /></svg>
        </button>
        <button type="button" class="pv-btn" [class.pv-btn--on]="fit()" [attr.aria-pressed]="fit()" (click)="fit.set(!fit())" aria-label="Fit to width">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" /></svg>
        </button>
        <button #closeBtn type="button" class="pv-btn pv-close" (click)="close()" aria-label="Close preview">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </button>
      </div>

      <div class="pv-scroll" #scroll (scroll)="onScroll()">
        @if (errored()) {
          <p class="pv-error" role="alert">This PDF could not be shown. Please reload the page.</p>
        } @else {
          @for (p of pageList(); track p) {
            <div class="pv-page-wrap" [style.min-height.px]="placeholderHeight()">
              <canvas #pageCanvas class="pv-canvas" [attr.data-page]="p"></canvas>
            </div>
          }
        }
        @if (loading() && !errored()) {
          <div class="pv-loading" aria-busy="true"><span class="pv-spinner" aria-hidden="true"></span><span class="pv-sr">Loading PDF…</span></div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .pv { position: fixed; inset: 0; z-index: var(--z-modal, 1000); display: flex; flex-direction: column; background: #1f2937; }
      .pv-bar { display: flex; align-items: center; gap: 0.5rem; padding: 0.625rem 1rem; background: #111827; color: #f9fafb; }
      .pv-name { font-weight: 600; font-size: 0.875rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 40%; }
      .pv-page { font-size: 0.8125rem; color: #d1d5db; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .pv-spacer { flex: 1; }
      .pv-zoom { min-width: 3rem; text-align: center; font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
      .pv-btn { width: 34px; height: 34px; display: grid; place-items: center; border: none; border-radius: 8px; background: transparent; color: #f9fafb; cursor: pointer; }
      .pv-btn svg { width: 18px; height: 18px; }
      .pv-btn:hover:not(:disabled), .pv-btn--on { background: rgba(255, 255, 255, 0.14); }
      .pv-btn:disabled { opacity: 0.35; cursor: not-allowed; }
      .pv-close { margin-left: 0.25rem; }
      .pv-scroll { position: relative; flex: 1; overflow: auto; padding: 1.5rem; }
      /* fit-content + auto margins: centred while narrower than the window, and scrollable to
         both edges when zoomed wider (flex centring would cut off the left edge). */
      .pv-page-wrap { width: fit-content; margin: 0 auto 1rem; }
      .pv-canvas { display: block; max-width: none; background: #fff; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3); user-select: none; }
      .pv-error { margin: 4rem auto; max-width: 360px; text-align: center; color: #f9fafb; font-weight: 600; line-height: 1.5; }
      .pv-loading { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
      .pv-spinner { width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, 0.25); border-top-color: #fff; animation: pv-spin 0.8s linear infinite; }
      .pv-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      @keyframes pv-spin { to { transform: rotate(360deg); } }
    `,
  ],
})
export class PdfPreviewComponent {
  /** The PDF's link as the lesson editor has it. */
  readonly url = input.required<string>();
  readonly name = input('PDF');
  /** A fresh link when the current one has run out (SEC61). */
  readonly renewUrl = input<(() => Promise<string | null>) | null>(null);
  readonly closed = output<void>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly scroll = viewChild<ElementRef<HTMLElement>>('scroll');
  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private readonly pageCanvases = viewChildren<ElementRef<HTMLCanvasElement>>('pageCanvas');

  protected readonly pages = signal(0);
  protected readonly page = signal(1);
  protected readonly pageList = computed(() => Array.from({ length: this.pages() }, (_, i) => i + 1));
  protected readonly zoomMin = ZOOM_MIN;
  protected readonly zoomMax = ZOOM_MAX;
  protected readonly zoom = signal(100);
  protected readonly fit = signal(true);
  protected readonly loading = signal(true);
  protected readonly errored = signal(false);
  private readonly aspect = signal(FALLBACK_ASPECT);
  /** The link in use: the editor's, or a renewed one. */
  private readonly src = signal('');

  protected readonly placeholderHeight = computed(() => Math.round(this.pageWidth() * this.aspect()));

  private pdfjsPromise: Promise<Pdfjs> | null = null;
  private doc: PDFDocumentProxy | null = null;
  private docUrl = '';
  private readonly rendered = new Set<number>();
  private readonly tasks = new Map<number, RenderTask>();
  private io: IntersectionObserver | null = null;
  private renewedAt = 0;

  constructor() {
    effect(() => this.src.set(this.url()));
    effect(() => {
      const url = this.src();
      if (url) untracked(() => void this.open(url));
    });
    // New pages mounted: watch them so each paints when it scrolls into view.
    effect(() => {
      const canvases = this.pageCanvases();
      untracked(() => this.observe(canvases));
    });
    // Zoom or fit changed: repaint at the new size.
    effect(() => {
      this.zoom();
      this.fit();
      untracked(() => this.repaintVisible());
    });
    // The admin content column is its own stacking layer (z-index 0), under the side menu;
    // the window lives at the top of the page while open so nothing covers it.
    afterNextRender(() => {
      document.body.appendChild(this.host.nativeElement);
      this.closeBtn()?.nativeElement.focus();
    });
    this.destroyRef.onDestroy(() => {
      this.io?.disconnect();
      this.cancelAll();
      Promise.resolve(this.doc?.destroy()).catch(() => undefined);
      this.host.nativeElement.remove();
    });
  }

  protected close(): void { this.closed.emit(); }

  protected zoomBy(dir: number): void {
    const from = this.fit() ? Math.round((this.pageWidth() / BASE_WIDTH) * 100) : this.zoom();
    this.fit.set(false);
    this.zoom.set(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(from / ZOOM_STEP) * ZOOM_STEP + dir * ZOOM_STEP)));
  }

  /** The page shown at the top of the scroll area becomes the current page. */
  protected onScroll(): void {
    const el = this.scroll()?.nativeElement;
    if (!el) return;
    const top = el.getBoundingClientRect().top + 40;
    for (const ref of this.pageCanvases()) {
      const r = ref.nativeElement.parentElement!.getBoundingClientRect();
      if (r.bottom > top) { this.page.set(Number(ref.nativeElement.dataset['page'])); return; }
    }
  }

  private pageWidth(): number {
    if (!this.fit()) return (BASE_WIDTH * this.zoom()) / 100;
    const el = this.scroll()?.nativeElement;
    const w = el ? el.clientWidth - 48 : BASE_WIDTH;
    return Math.max(200, Math.min(w, 1100));
  }

  private loadPdfjs(): Promise<Pdfjs> {
    return (this.pdfjsPromise ??= import('pdfjs-dist').then(async (pdfjs) => {
      // Re-wrap the worker with a JS type, in case the host serves .mjs with another type.
      const workerUrl = new URL('pdf.worker.min.mjs', document.baseURI).href;
      try {
        const res = await fetch(workerUrl);
        if (res.ok) {
          const blob = await res.blob();
          const js = blob.type.includes('javascript') ? blob : new Blob([await blob.arrayBuffer()], { type: 'text/javascript' });
          pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(js);
          return pdfjs;
        }
      } catch { /* fall through to the plain address */ }
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    }));
  }

  /** Open the document at this link, keeping the page the admin was on. */
  private async open(url: string): Promise<void> {
    const keepPage = this.page();
    this.cancelAll();
    this.rendered.clear();
    const old = this.doc;
    this.doc = null;
    Promise.resolve(old?.destroy()).catch(() => undefined);
    this.docUrl = url;
    try {
      const pdfjs = await this.loadPdfjs();
      // Cookies only for the same-origin media API; the CDN's signed link needs none.
      const doc = await pdfjs.getDocument({ url, withCredentials: url.startsWith('/') }).promise;
      if (this.docUrl !== url) { void doc.destroy(); return; }
      this.doc = doc;
      const first = (await doc.getPage(1)).getViewport({ scale: 1 });
      this.aspect.set(first.height / first.width);
      this.pages.set(doc.numPages);
      this.errored.set(false);
      requestAnimationFrame(() => {
        if (keepPage > 1) this.scrollToPage(keepPage);
        this.repaintVisible();
      });
    } catch {
      if (this.docUrl === url) void this.failed(url);
    }
  }

  /** A load failed: renew the link once and reopen on the same page, else show the error. */
  private async failed(url: string): Promise<void> {
    const renew = this.renewUrl();
    const now = Date.now();
    if (renew && now - this.renewedAt >= RENEW_GAP_MS) {
      this.renewedAt = now;
      const fresh = await renew().catch(() => null);
      if (this.docUrl !== url) return;
      if (fresh && fresh !== url) { this.src.set(fresh); return; }
    }
    this.errored.set(true);
    this.loading.set(false);
  }

  private observe(canvases: readonly ElementRef<HTMLCanvasElement>[]): void {
    this.io?.disconnect();
    const root = this.scroll()?.nativeElement;
    if (!root || !canvases.length) return;
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) this.paint(Number((e.target as HTMLElement).dataset['page']));
      },
      { root, rootMargin: '600px 0px' },
    );
    for (const c of canvases) this.io.observe(c.nativeElement);
  }

  private repaintVisible(): void {
    this.cancelAll();
    this.rendered.clear();
    const root = this.scroll()?.nativeElement;
    if (!root) return;
    const box = root.getBoundingClientRect();
    for (const ref of this.pageCanvases()) {
      const r = ref.nativeElement.parentElement!.getBoundingClientRect();
      if (r.bottom >= box.top - 600 && r.top <= box.bottom + 600) this.paint(Number(ref.nativeElement.dataset['page']));
    }
  }

  private async paint(n: number): Promise<void> {
    const doc = this.doc;
    if (!doc || this.rendered.has(n) || this.tasks.has(n)) return;
    const canvas = this.pageCanvases().find((r) => Number(r.nativeElement.dataset['page']) === n)?.nativeElement;
    if (!canvas) return;
    const url = this.docUrl;
    let task: RenderTask | null = null;
    try {
      const pg = await doc.getPage(n);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const cssWidth = this.pageWidth();
      const base = pg.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      const viewport = pg.getViewport({ scale: (cssWidth / base.width) * dpr });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${viewport.height / dpr}px`;
      task = pg.render({ canvasContext: ctx, viewport });
      this.tasks.set(n, task);
      await task.promise;
      this.rendered.add(n);
      this.loading.set(false);
    } catch (err) {
      if ((err as { name?: string })?.name === 'RenderingCancelledException') return;
      if (this.docUrl === url) void this.failed(url);
    } finally {
      if (task && this.tasks.get(n) === task) this.tasks.delete(n);
    }
  }

  private scrollToPage(n: number): void {
    const ref = this.pageCanvases().find((r) => Number(r.nativeElement.dataset['page']) === n);
    ref?.nativeElement.parentElement?.scrollIntoView({ block: 'start' });
  }

  private cancelAll(): void {
    for (const t of this.tasks.values()) { try { t.cancel(); } catch { /* already done */ } }
    this.tasks.clear();
  }
}
