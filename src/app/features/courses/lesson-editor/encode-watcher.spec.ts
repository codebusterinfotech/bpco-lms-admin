// LF36 (user 2026-11-08, option a): the video editor showed "0%" for minutes. The watcher shows
// the real Bunny state, keeps one polling loop, slows down, stops after a time limit, and says
// when the status cannot be checked.
import { EncodeStatus, EncodeWatcher } from './encode-watcher';

describe('EncodeWatcher (LF36)', () => {
  let answers: Array<EncodeStatus | Error>;
  let calls: number;
  let ready: boolean[];
  let w: EncodeWatcher;

  const check = async (): Promise<EncodeStatus> => {
    calls++;
    const a = answers.length > 1 ? answers.shift()! : answers[0];
    if (a instanceof Error) throw a;
    return a;
  };
  /** Move the fake clock (timers and Date) on, letting pending checks answer. */
  const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
    answers = [];
    calls = 0;
    ready = [];
    w = new EncodeWatcher(check, (was) => ready.push(was));
  });
  afterEach(() => {
    w.stop();
    vi.useRealTimers();
  });

  it('shows "queued" while Bunny has not started, then the real percent, then ready', async () => {
    answers = [
      { encoding: true, progress: 0, state: 'queued' },
      { encoding: true, progress: 40, state: 'processing' },
      { encoding: false, progress: 100, state: 'ready' },
    ];
    w.start(true);
    await advance(0);
    expect(w.view()).toEqual({ phase: 'queued', progress: 0 });
    await advance(3000);
    expect(w.view()).toEqual({ phase: 'processing', progress: 40 });
    await advance(3000);
    expect(w.view()).toEqual({ phase: 'ready', progress: 100 });
    expect(ready).toEqual([true]);
  });

  it('a video that is already ready shows no processing and does not reload the player', async () => {
    answers = [{ encoding: false, progress: 100, state: 'ready' }];
    w.start(false);
    expect(w.view().phase).toBe('checking');
    await advance(0);
    expect(w.view().phase).toBe('ready');
    expect(ready).toEqual([false]);
  });

  it('says the check failed after 3 failures in a row, and keeps trying', async () => {
    answers = [new Error('network'), new Error('network'), { encoding: true, progress: 0, state: 'check_failed' }, { encoding: true, progress: 10, state: 'processing' }];
    w.start(true);
    await advance(0);
    await advance(5000);
    expect(w.view().phase).toBe('processing'); // one or two failures: no alarm yet
    await advance(5000);
    expect(w.view().phase).toBe('check_failed');
    await advance(5000);
    expect(w.view()).toEqual({ phase: 'processing', progress: 10 });
  });

  it('slows to every 10 s after 2 minutes and stops after 20 minutes', async () => {
    answers = [{ encoding: true, progress: 5, state: 'processing' }];
    w.start(true);
    await advance(2 * 60_000); // fast phase: every 3 s
    const fast = calls;
    expect(fast).toBeGreaterThanOrEqual(38);
    await advance(60_000);
    expect(calls - fast).toBeLessThanOrEqual(7); // slow phase: every 10 s
    await advance(20 * 60_000);
    expect(w.view().phase).toBe('timed_out');
    const atStop = calls;
    await advance(60_000);
    expect(calls).toBe(atStop);
  });

  it('Check again starts a fresh round; stop() and a restart never leave two loops', async () => {
    answers = [{ encoding: true, progress: 5, state: 'processing' }];
    w.start(true);
    w.start(true); // reopened while a check was still running
    await advance(0);
    const before = calls;
    await advance(3000);
    expect(calls - before).toBe(1); // one loop, not two
    w.stop();
    const stopped = calls;
    await advance(30_000);
    expect(calls).toBe(stopped);
  });
});
