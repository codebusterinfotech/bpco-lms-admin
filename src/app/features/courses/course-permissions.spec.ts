// OP188: who may change Settings, publish, archive and unarchive a course.
import { describe, expect, it } from 'vitest';
import { canManageCourse } from './course-permissions';

describe('canManageCourse (OP188)', () => {
  it('lets a workspace admin manage any course', () => {
    expect(canManageCourse(true, 'u1', 'someone-else')).toBe(true);
  });
  it('lets the owner manage their course', () => {
    expect(canManageCourse(false, 'u1', 'u1')).toBe(true);
  });
  it('does not let a collaborator manage it', () => {
    expect(canManageCourse(false, 'u1', 'owner')).toBe(false);
  });
  it('does not let anyone manage it before the user or owner is known', () => {
    expect(canManageCourse(false, undefined, undefined)).toBe(false);
    expect(canManageCourse(false, 'u1', null)).toBe(false);
  });
});
