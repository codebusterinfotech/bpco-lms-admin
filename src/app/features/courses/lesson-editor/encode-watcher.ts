import { signal } from '@angular/core';

import { EncodeStatus } from '../../../core/api/course.types';
export type { EncodeStatus };

/**
 * What the editor shows:
 * - checking: first look at a video that may already be ready (no overlay);
 * - queued / processing: Bunny is working on it (real percent);
 * - check_failed: 3 checks in a row could not reach Bunny, still trying;
 * - timed_out: not ready after 20 minutes, polling stopped ("Check again");
 * - ready / error: final.
 */
export type EncodePhase = 'idle' | 'checking' | 'queued' | 'processing' | 'check_failed' | 'timed_out' | 'ready' | 'error';
export interface EncodeView {
  phase: EncodePhase;
  progress: number;
}

export const ENCODE_TIMING = {
  fastMs: 3000, // first 2 minutes
  slowMs: 10_000, // after that
  slowAfterMs: 2 * 60_000,
  failRetryMs: 5000,
  failuresBeforeNotice: 3,
  giveUpMs: 20 * 60_000,
};

/**
 * LF36: polls the encode status of one Bunny video. One loop at a time (a restart or stop
 * cancels the old loop even while its check is still running), slower after 2 minutes,
 * stops after 20 minutes, and a failing check is shown instead of looking like "0%".
 */
export class EncodeWatcher {
  readonly view = signal<EncodeView>({ phase: 'idle', progress: 0 });
  private run = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  private failures = 0;
  private sawEncoding = false;

  constructor(
    private readonly check: () => Promise<EncodeStatus>,
    /** Called once the video is ready; `wasEncoding` is true when it was seen processing first. */
    private readonly onReady: (wasEncoding: boolean) => void,
    private readonly now: () => number = () => Date.now(),
    private readonly timing = ENCODE_TIMING,
  ) {}

  /** `justUploaded`: show processing straight away instead of a quiet first check. */
  start(justUploaded: boolean): void {
    this.stop();
    const run = this.run;
    this.startedAt = this.now();
    this.failures = 0;
    this.sawEncoding = justUploaded;
    this.view.set({ phase: justUploaded ? 'processing' : 'checking', progress: 0 });
    void this.tick(run);
  }

  stop(): void {
    this.run++;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private async tick(run: number): Promise<void> {
    let s: EncodeStatus | null;
    try {
      s = await this.check();
    } catch {
      s = null;
    }
    if (run !== this.run) return; // stopped or restarted meanwhile

    if (!s || s.state === 'check_failed') {
      this.failures++;
      if (this.failures >= this.timing.failuresBeforeNotice) {
        this.view.update((v) => ({ phase: 'check_failed', progress: v.progress }));
      }
      return this.next(run, this.timing.failRetryMs);
    }
    this.failures = 0;
    if (s.state === 'ready') {
      this.view.set({ phase: 'ready', progress: 100 });
      this.stop();
      this.onReady(this.sawEncoding);
      return;
    }
    if (s.state === 'error') {
      this.view.set({ phase: 'error', progress: s.progress ?? 0 });
      this.stop();
      return;
    }
    this.sawEncoding = true;
    this.view.set({ phase: s.state === 'queued' ? 'queued' : 'processing', progress: s.progress ?? 0 });
    this.next(run, 0);
  }

  private next(run: number, atLeastMs: number): void {
    const elapsed = this.now() - this.startedAt;
    if (elapsed >= this.timing.giveUpMs) {
      this.view.update((v) => ({ phase: 'timed_out', progress: v.progress }));
      this.stop();
      return;
    }
    const delay = Math.max(atLeastMs, elapsed >= this.timing.slowAfterMs ? this.timing.slowMs : this.timing.fastMs);
    this.timer = setTimeout(() => void this.tick(run), delay);
  }
}
