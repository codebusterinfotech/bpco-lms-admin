// Unit tests for how the admin app shows plan limits (BP-1.8).
import type { WorkspaceStatusInfo } from './auth.models';
import { nearLimitLines, storageFullMessage, userLimitMessage } from './workspace-limits';

const GB = 1024 ** 3;
const ws = (users: { used: number; max: number | null }, storage: { usedBytes: number; maxBytes: number | null }) =>
  ({ status: 'active', billingUrl: 'x', usage: { users, storage } }) as unknown as WorkspaceStatusInfo;

describe('workspace limits (admin)', () => {
  it('user limit message only when no one more fits', () => {
    expect(userLimitMessage(ws({ used: 49, max: 50 }, { usedBytes: 0, maxBytes: null }))).toBeNull();
    expect(userLimitMessage(ws({ used: 50, max: 50 }, { usedBytes: 0, maxBytes: null }))).toBe(
      'Your plan allows 50 users. Upgrade your plan, or deactivate someone you no longer need.',
    );
    expect(userLimitMessage(ws({ used: 500, max: null }, { usedBytes: 0, maxBytes: null }))).toBeNull();
    expect(userLimitMessage(null)).toBeNull();
  });

  it('storage full when the new bytes would not fit', () => {
    const w = ws({ used: 1, max: null }, { usedBytes: 4.9 * GB, maxBytes: 5 * GB });
    expect(storageFullMessage(w, 0.05 * GB)).toBeNull();
    expect(storageFullMessage(w, 0.2 * GB)).toBe(
      'Storage is full: 4.9 GB of 5 GB used. Upgrade your plan or delete old content.',
    );
    expect(storageFullMessage(ws({ used: 1, max: null }, { usedBytes: 99 * GB, maxBytes: null }), GB)).toBeNull();
  });

  it('banner lines at 90% or more', () => {
    expect(nearLimitLines(ws({ used: 44, max: 50 }, { usedBytes: 4 * GB, maxBytes: 5 * GB }))).toEqual([]);
    expect(nearLimitLines(ws({ used: 45, max: 50 }, { usedBytes: 4.6 * GB, maxBytes: 5 * GB }))).toEqual([
      '45 of 50 users',
      '4.6 GB of 5 GB storage used',
    ]);
  });
});
