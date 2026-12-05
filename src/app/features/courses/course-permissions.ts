// src/app/features/courses/course-permissions.ts
// OP188 (DEC-218 Q4, user 2026-12-05): Settings, Publish, Archive and Unarchive are for the course
// owner and workspace admins; a collaborator edits content only. The API refuses the rest
// (course_owner_only); the screens use this so no button leads to a refusal.

/** True for a workspace admin or the course's owner; false for a collaborator. */
export function canManageCourse(isAdmin: boolean, userId: string | null | undefined, ownerId: string | null | undefined): boolean {
  return isAdmin || (!!userId && userId === ownerId);
}
