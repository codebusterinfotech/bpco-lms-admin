// src/app/layout/admin-layout/notification-stream-keeper.ts
/** OP115: the notification stream closes after the tab has been hidden this long. */
export const STREAM_IDLE_CLOSE_MS = 5 * 60_000;

/**
 * Keeps the admin notification stream (SSE) open only while it is useful (OP115, user 2026-11-25).
 * Each open stream costs the API a session check every 30 s, so a tab hidden for 5 minutes closes
 * its stream; when the admin comes back the stream reopens and `onResume` reloads the bell, so
 * notices made in the meantime still show. Plain class (no Angular) so it is easy to test.
 */
export class NotificationStreamKeeper {
  private stream: EventSource | null = null;
  private hiddenTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly openStream: () => EventSource,
    private readonly onNotice: () => void,
    private readonly onResume: () => void,
    private readonly doc: Document = document,
    private readonly idleMs = STREAM_IDLE_CLOSE_MS,
  ) {}

  /** Open the stream and start watching tab visibility. */
  start(): void {
    this.open();
    this.doc.addEventListener('visibilitychange', this.onVisibility);
  }

  /** Close everything (component destroyed). */
  stop(): void {
    this.doc.removeEventListener('visibilitychange', this.onVisibility);
    this.clearTimer();
    this.close();
  }

  get isOpen(): boolean {
    return this.stream !== null;
  }

  private readonly onVisibility = (): void => {
    if (this.doc.visibilityState === 'hidden') {
      if (!this.hiddenTimer && this.stream) this.hiddenTimer = setTimeout(() => { this.hiddenTimer = null; this.close(); }, this.idleMs);
      return;
    }
    this.clearTimer();
    if (!this.stream) {
      this.onResume();
      this.open();
    }
  };

  private open(): void {
    if (this.stream) return;
    try {
      this.stream = this.openStream();
      this.stream.addEventListener('notification.created', () => this.onNotice());
      this.stream.onerror = () => { /* browser auto-reconnects */ };
    } catch { /* SSE unsupported: the first load still fills the bell */ }
  }

  private close(): void {
    this.stream?.close();
    this.stream = null;
  }

  private clearTimer(): void {
    if (this.hiddenTimer) { clearTimeout(this.hiddenTimer); this.hiddenTimer = null; }
  }
}
