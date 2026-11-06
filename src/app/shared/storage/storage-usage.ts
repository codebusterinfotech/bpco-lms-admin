// LF22: shared storage maths for the Courses list meter and the builder storage pop-up.
// Usage comes from GET /workspace-status (usage.storage): all courses that are not deleted,
// against the plan's limit (maxBytes null = no limit).

export interface StorageUsage {
  usedBytes: number;
  maxBytes: number | null;
}
/** ok under 80%, warn from 80%, full from 95% (same thresholds as the dashboard alert). */
export type StorageLevel = 'ok' | 'warn' | 'full';

/** "11 KB", "1.3 MB", "17 MB", "2 GB", "2.1 GB"; "0 MB" for nothing. */
export function fmtStorage(bytes: number | null | undefined): string {
  if (!bytes) return '0 MB';
  const trim = (n: string) => n.replace(/\.0$/, '');
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (mb < 1024) return `${trim(mb.toFixed(mb < 10 ? 1 : 0))} MB`;
  return `${trim((mb / 1024).toFixed(1))} GB`;
}

/** Rounded share of the plan used, or null when the plan has no storage limit. */
export function storagePercent(u: StorageUsage | null | undefined): number | null {
  if (!u?.maxBytes) return null;
  return Math.round((u.usedBytes / u.maxBytes) * 100);
}

export function storageLevel(pct: number | null): StorageLevel {
  if (pct === null) return 'ok';
  if (pct >= 95) return 'full';
  if (pct >= 80) return 'warn';
  return 'ok';
}

export interface StorageSplit {
  courseBytes: number;
  otherBytes: number;
  freeBytes: number;
  /** Bar widths in percent; they add up to 100. A course with any data gets at least 1% so it shows. */
  coursePct: number;
  otherPct: number;
  freePct: number;
}

/** This course / other courses / free space on the plan; null with no limit. */
export function storageSplit(courseBytes: number, u: StorageUsage | null | undefined): StorageSplit | null {
  if (!u?.maxBytes) return null;
  const course = Math.max(0, Math.min(courseBytes, u.usedBytes));
  const other = Math.max(0, u.usedBytes - course);
  const free = Math.max(0, u.maxBytes - u.usedBytes);
  const whole = Math.max(u.maxBytes, u.usedBytes);
  let coursePct = (course / whole) * 100;
  if (course > 0 && coursePct < 1) coursePct = 1;
  let otherPct = (other / whole) * 100;
  let freePct = (free / whole) * 100;
  // Keep the total at 100 after the 1% sliver: take it from free space first, then other courses.
  const extra = coursePct + otherPct + freePct - 100;
  if (extra > 0) {
    const fromFree = Math.min(extra, freePct);
    freePct -= fromFree;
    otherPct = Math.max(0, otherPct - (extra - fromFree));
  }
  return { courseBytes: course, otherBytes: other, freeBytes: free, coursePct, otherPct, freePct };
}
