// src/app/core/upload/upload-limits.ts

/**
 * Client-side mirror of the API's upload caps
 * (`elevity-hub-api/src/common/upload-limits.ts`). Keep the two in sync — if
 * they drift, the UI either blocks a file the server would accept or lets a
 * doomed upload run to completion before the server rejects it.
 *
 * This check is a courtesy, not a control: it fails fast and explains the limit
 * in the picker. The server is what actually enforces.
 */
export const UPLOAD_LIMITS = {
  /** Video lesson source file. */
  video: 500 * 1024 * 1024,
  /** Audio lesson source file (mp3/m4a). */
  audio: 100 * 1024 * 1024,
  /** PDF lesson document. */
  pdf: 50 * 1024 * 1024,
  /** One image in a gallery lesson (the cap is per file, not per batch). */
  galleryImage: 10 * 1024 * 1024,
  /** Course cover / square thumbnail — posted inline as a data URL. */
  courseImage: 5 * 1024 * 1024,
  /** Audio lesson poster image — posted inline as a data URL. */
  lessonThumbnail: 5 * 1024 * 1024,
  /** Tenant branding logo (PNG or SVG). */
  tenantLogo: 2 * 1024 * 1024,
  /** Certificate signatory signature PNG. */
  signature: 500 * 1024,
  /** Serialized HTML of a text lesson (not a file, but capped the same way). */
  lessonTextHtml: 5 * 1024 * 1024,
} as const;

/** Images accepted in a single gallery-lesson upload request. */
export const MAX_GALLERY_UPLOAD = 20;

/** Human-readable size for error copy: 524288 → "512 KB", 5242880 → "5 MB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${round(bytes / 1024 ** 3)} GB`;
  if (bytes >= 1024 * 1024) return `${round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${round(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}

function round(n: number): string {
  return (Math.round(n * 10) / 10).toString();
}

/**
 * Standard "too large" copy, so every picker in the admin explains an
 * over-sized file the same way.
 *
 * @param label sentence-initial subject, e.g. 'This video', 'The cover image'
 */
export function tooLargeMessage(file: File, maxBytes: number, label: string): string {
  const max = formatBytes(maxBytes);
  const actual = formatBytes(file.size);
  // Rounding can render the actual size and the cap identically (5 MB + 1 byte
  // is still "5 MB"), which reads as a contradiction — say "just over" instead.
  return actual === max
    ? `${label} is just over the ${max} limit. Please choose a smaller file.`
    : `${label} is ${actual} — over the ${max} limit. Please choose a smaller file.`;
}

/** True when the file fits the cap. Pair with `tooLargeMessage()` for the copy. */
export function withinLimit(file: File, maxBytes: number): boolean {
  return file.size <= maxBytes;
}
