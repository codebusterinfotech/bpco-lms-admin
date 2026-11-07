// src/app/shared/format/clip-length.ts
/**
 * LF28: a video/audio clip length in the same words the learner app uses:
 * "22 sec", "1 min", "13 min 24 sec", "1 hr 5 min". Empty for null or 0.
 */
export function formatClipLength(secs: number | null | undefined): string {
  if (secs == null || secs <= 0) return '';
  const s = Math.round(secs);
  if (s < 60) return `${s} sec`;
  const mins = Math.floor(s / 60);
  const rest = s % 60;
  if (mins >= 60) {
    const total = Math.round(s / 60);
    const h = Math.floor(total / 60);
    const m = total % 60;
    return m ? `${h} hr ${m} min` : `${h} hr`;
  }
  return rest ? `${mins} min ${rest} sec` : `${mins} min`;
}
