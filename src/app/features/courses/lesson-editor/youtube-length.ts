// OP182 (DEC-222 answer 2a): the lesson editor reads a YouTube video's length with YouTube's own
// player, hidden and muted, when the admin saves the link. No Google key (DEC-55 kept). The server
// counts a learner's watching against this length; with none, it can only check that the video played.

/** The small part of YouTube's IFrame Player API used here. */
export interface YtLengthApi {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, unknown>;
      events?: { onReady?: () => void; onError?: () => void };
    },
  ) => { getDuration(): number; destroy(): void };
}

declare global {
  interface Window {
    YT?: YtLengthApi & Record<string, unknown>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YtLengthApi> | null = null;
/** Loads YouTube's IFrame API script at most once; rejects after `timeoutMs`. */
export function loadYoutubeApi(timeoutMs = 8000): Promise<YtLengthApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (apiPromise ??= new Promise<YtLengthApi>((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('yt-api-timeout')), timeoutMs);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      clearTimeout(to);
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('yt-api-missing'));
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { clearTimeout(to); reject(new Error('yt-api-load-error')); };
      document.head.appendChild(s);
    }
  }).catch((e) => { apiPromise = null; throw e; }));
}

/**
 * The video's length in whole seconds, or null when YouTube could not tell within `timeoutMs`
 * (script blocked, video removed or private). The hidden player is always removed.
 */
export async function readYoutubeLength(
  videoId: string,
  opts: { loadApi?: () => Promise<YtLengthApi>; timeoutMs?: number } = {},
): Promise<number | null> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const started = Date.now();
  let api: YtLengthApi;
  try {
    api = await (opts.loadApi ?? (() => loadYoutubeApi(timeoutMs)))();
  } catch {
    return null;
  }
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:-10000px;top:0;width:320px;height:180px;overflow:hidden;';
  const inner = document.createElement('div');
  box.appendChild(inner);
  document.body.appendChild(box);
  let player: { getDuration(): number; destroy(): void } | null = null;
  let poll: ReturnType<typeof setInterval> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await new Promise<number | null>((resolve) => {
      timer = setTimeout(() => resolve(null), Math.max(0, timeoutMs - (Date.now() - started)));
      player = new api.Player(inner, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        width: 320,
        height: 180,
        playerVars: { autoplay: 0, mute: 1, controls: 0 },
        events: {
          // The length can arrive a moment after the player is ready.
          onReady: () => {
            const check = () => {
              const d = player?.getDuration() ?? 0;
              if (d > 0) resolve(Math.round(d));
            };
            check();
            poll = setInterval(check, 250);
          },
          onError: () => resolve(null),
        },
      });
    });
  } finally {
    if (poll) clearInterval(poll);
    if (timer) clearTimeout(timer);
    try { (player as { destroy(): void } | null)?.destroy(); } catch { /* ignore */ }
    box.remove();
  }
}
