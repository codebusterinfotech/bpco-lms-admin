// OP115: a hidden admin tab stops costing the server; coming back restores the live bell.
import { NotificationStreamKeeper, STREAM_IDLE_CLOSE_MS } from './notification-stream-keeper';

class FakeStream {
  closed = false;
  onerror: (() => void) | null = null;
  private handlers: Record<string, () => void> = {};
  addEventListener(type: string, fn: () => void) { this.handlers[type] = fn; }
  emit(type: string) { this.handlers[type]?.(); }
  close() { this.closed = true; }
}

describe('NotificationStreamKeeper (OP115)', () => {
  let visibility: 'visible' | 'hidden';
  let doc: Document;
  let streams: FakeStream[];
  let notices: number;
  let resumes: number;

  const make = () => {
    const k = new NotificationStreamKeeper(
      () => { const s = new FakeStream(); streams.push(s); return s as unknown as EventSource; },
      () => notices++,
      () => resumes++,
      doc,
    );
    k.start();
    return k;
  };
  const setVisibility = (v: 'visible' | 'hidden') => { visibility = v; doc.dispatchEvent(new Event('visibilitychange')); };

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    streams = []; notices = 0; resumes = 0;
    const target = new EventTarget();
    Object.defineProperty(target, 'visibilityState', { get: () => visibility });
    doc = target as unknown as Document;
  });
  afterEach(() => vi.useRealTimers());

  it('OP115: a tab hidden for 5 minutes closes its stream', () => {
    const k = make();
    expect(k.isOpen).toBe(true);
    setVisibility('hidden');
    vi.advanceTimersByTime(STREAM_IDLE_CLOSE_MS - 1);
    expect(streams[0].closed).toBe(false);
    vi.advanceTimersByTime(1);
    expect(streams[0].closed).toBe(true);
    expect(k.isOpen).toBe(false);
  });

  it('OP115: a short look away keeps the same stream (no reconnect)', () => {
    const k = make();
    setVisibility('hidden');
    vi.advanceTimersByTime(60_000);
    setVisibility('visible');
    vi.advanceTimersByTime(STREAM_IDLE_CLOSE_MS);
    expect(streams.length).toBe(1);
    expect(k.isOpen).toBe(true);
    expect(resumes).toBe(0);
  });

  it('OP115: coming back reopens the stream and reloads the bell; new notices still arrive', () => {
    const k = make();
    setVisibility('hidden');
    vi.advanceTimersByTime(STREAM_IDLE_CLOSE_MS);
    setVisibility('visible');
    expect(resumes).toBe(1);
    expect(streams.length).toBe(2);
    expect(k.isOpen).toBe(true);
    streams[1].emit('notification.created');
    expect(notices).toBe(1);
  });

  it('OP115: stop closes the stream and ignores later visibility changes', () => {
    const k = make();
    k.stop();
    expect(streams[0].closed).toBe(true);
    setVisibility('hidden');
    setVisibility('visible');
    expect(streams.length).toBe(1);
  });
});
