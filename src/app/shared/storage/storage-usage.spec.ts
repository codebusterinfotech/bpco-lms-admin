// LF22: shared storage maths for the Courses list meter and the builder storage pop-up.
import { fmtStorage, storageLevel, storagePercent, storageSplit } from './storage-usage';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

describe('fmtStorage', () => {
  it('shows KB under 1 MB, trims a trailing .0, and 0 MB for nothing', () => {
    expect(fmtStorage(0)).toBe('0 MB');
    expect(fmtStorage(undefined)).toBe('0 MB');
    expect(fmtStorage(300)).toBe('1 KB');
    expect(fmtStorage(11 * 1024)).toBe('11 KB');
    expect(fmtStorage(1.25 * MB)).toBe('1.3 MB');
    expect(fmtStorage(17 * MB)).toBe('17 MB');
    expect(fmtStorage(2 * GB)).toBe('2 GB');
    expect(fmtStorage(2.14 * GB)).toBe('2.1 GB');
  });
});

describe('storagePercent and storageLevel', () => {
  it('is null with no plan limit, else the rounded share of the plan', () => {
    expect(storagePercent({ usedBytes: 5 * GB, maxBytes: null })).toBeNull();
    expect(storagePercent({ usedBytes: 2.1 * GB, maxBytes: 10 * GB })).toBe(21);
    expect(storagePercent({ usedBytes: 12 * GB, maxBytes: 10 * GB })).toBe(120);
  });
  it('is ok under 80%, warn from 80%, full from 95%, ok with no limit', () => {
    expect(storageLevel(null)).toBe('ok');
    expect(storageLevel(79)).toBe('ok');
    expect(storageLevel(80)).toBe('warn');
    expect(storageLevel(94)).toBe('warn');
    expect(storageLevel(95)).toBe('full');
    expect(storageLevel(120)).toBe('full');
  });
});

describe('storageSplit', () => {
  it('splits the plan into this course, other courses and free space (bar widths add up to 100)', () => {
    const s = storageSplit(1 * GB, { usedBytes: 3 * GB, maxBytes: 10 * GB })!;
    expect(s).toEqual({ courseBytes: 1 * GB, otherBytes: 2 * GB, freeBytes: 7 * GB, coursePct: 10, otherPct: 20, freePct: 70 });
  });
  it('gives a tiny course a visible sliver, and never goes below zero free space', () => {
    const tiny = storageSplit(1024, { usedBytes: 2 * GB, maxBytes: 10 * GB })!;
    expect(tiny.coursePct).toBeGreaterThanOrEqual(1);
    expect(tiny.coursePct + tiny.otherPct + tiny.freePct).toBeCloseTo(100, 5);
    const over = storageSplit(1 * GB, { usedBytes: 12 * GB, maxBytes: 10 * GB })!;
    expect(over.freeBytes).toBe(0);
    expect(over.freePct).toBe(0);
    expect(over.coursePct + over.otherPct).toBeCloseTo(100, 5);
  });
  it('is null with no plan limit (no bar)', () => {
    expect(storageSplit(1 * GB, { usedBytes: 3 * GB, maxBytes: null })).toBeNull();
  });
});
