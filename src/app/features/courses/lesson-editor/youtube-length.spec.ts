// OP182 (DEC-222 answer 2a): the editor reads a YouTube video's length with YouTube's own player.
import { readYoutubeLength, type YtLengthApi } from './youtube-length';

/** A stand-in for YouTube's player: its length is whatever `lengths` returns on each read. */
function fakeApi(o: { lengths?: number[]; error?: boolean; ready?: boolean }) {
  const made: { destroyed: boolean }[] = [];
  const api: YtLengthApi = {
    Player: class {
      private reads = 0;
      private readonly me = { destroyed: false };
      constructor(_el: HTMLElement, opts: { events?: { onReady?: () => void; onError?: () => void } }) {
        made.push(this.me);
        setTimeout(() => (o.error ? opts.events?.onError?.() : o.ready !== false ? opts.events?.onReady?.() : undefined), 10);
      }
      getDuration() {
        const l = o.lengths ?? [];
        return l[Math.min(this.reads++, l.length - 1)] ?? 0;
      }
      destroy() { this.me.destroyed = true; }
    },
  };
  return { api, made };
}

describe('readYoutubeLength (OP182)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const run = async (p: Promise<number | null>, ms = 15_000) => {
    await vi.advanceTimersByTimeAsync(ms);
    return p;
  };

  it('YL-01 gives the length in whole seconds and removes the hidden player', async () => {
    const { api, made } = fakeApi({ lengths: [142.4] });
    expect(await run(readYoutubeLength('abcdefghijk', { loadApi: async () => api }))).toBe(142);
    expect(made[0].destroyed).toBe(true);
    expect(document.querySelectorAll('div[aria-hidden="true"]')).toHaveLength(0);
  });

  it('YL-02 waits for a length that arrives a moment after the player is ready', async () => {
    const { api } = fakeApi({ lengths: [0, 0, 0, 61] });
    expect(await run(readYoutubeLength('abcdefghijk', { loadApi: async () => api }))).toBe(61);
  });

  it('YL-03 no length (removed or private video, or nothing within the time): null', async () => {
    expect(await run(readYoutubeLength('abcdefghijk', { loadApi: async () => fakeApi({ error: true }).api }))).toBeNull();
    expect(await run(readYoutubeLength('abcdefghijk', { loadApi: async () => fakeApi({ ready: false }).api, timeoutMs: 3000 }))).toBeNull();
    expect(await run(readYoutubeLength('abcdefghijk', { loadApi: async () => { throw new Error('blocked'); } }))).toBeNull();
    expect(document.querySelectorAll('div[aria-hidden="true"]')).toHaveLength(0);
  });
});
