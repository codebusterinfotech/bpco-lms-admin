// src/app/core/auth/workspace-limits.ts
// Plan limits as the admin app shows them (BP-1.8, DEC-16). Same wording as the API.
import type { WorkspaceStatusInfo } from './auth.models';

const GB = 1024 ** 3;
const gb = (bytes: number) => Math.round((bytes / GB) * 10) / 10;

/** "Your plan allows 50 users…" when no one more can be added, else null. */
export function userLimitMessage(ws: WorkspaceStatusInfo | null): string | null {
  const u = ws?.usage?.users;
  if (!u?.max || u.used < u.max) return null;
  return `Your plan allows ${u.max} ${u.max === 1 ? 'user' : 'users'}. Upgrade your plan, or deactivate someone you no longer need.`;
}

/** "Storage is full…" when `bytes` more would not fit, else null. */
export function storageFullMessage(ws: WorkspaceStatusInfo | null, bytes: number): string | null {
  const s = ws?.usage?.storage;
  if (!s?.maxBytes || s.usedBytes + bytes <= s.maxBytes) return null;
  return `Storage is full: ${gb(s.usedBytes)} GB of ${gb(s.maxBytes)} GB used. Upgrade your plan or delete old content.`;
}

/** Banner lines at 90% or more of a limit. */
export function nearLimitLines(ws: WorkspaceStatusInfo | null): string[] {
  const lines: string[] = [];
  const u = ws?.usage?.users;
  if (u?.max && u.used >= u.max * 0.9) lines.push(`${u.used} of ${u.max} users`);
  const s = ws?.usage?.storage;
  if (s?.maxBytes && s.usedBytes >= s.maxBytes * 0.9) lines.push(`${gb(s.usedBytes)} GB of ${gb(s.maxBytes)} GB storage used`);
  return lines;
}
