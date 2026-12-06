// src/app/features/courses/course-archive.ts
// OP189 (DEC-218 Q9, wording agreed with the user 2026-12-05): the confirm boxes before Archive
// and Unarchive, used by the Courses list and by Settings › Danger zone.
import type { Confirmation } from 'primeng/api';

type Box = Pick<Confirmation, 'header' | 'message' | 'acceptLabel' | 'rejectLabel'>;

export const ARCHIVE_CONFIRM: Box = {
  header: 'Archive this course?',
  message:
    "Archived courses can't be edited or assigned to new learners. Learners already enrolled keep their access and progress. You can unarchive it later.",
  acceptLabel: 'Archive',
  rejectLabel: 'Cancel',
};

/** A course published before comes back Published; one archived as a draft comes back as a Draft. */
export function unarchiveConfirm(wasPublished: boolean): Box {
  return {
    header: 'Unarchive this course?',
    message: wasPublished
      ? 'The course becomes Published again. You can edit it and assign it to learners, and its re-enrolment setting starts working again.'
      : 'The course goes back to Draft. You can edit it and publish it when it is ready.',
    acceptLabel: 'Unarchive',
    rejectLabel: 'Cancel',
  };
}
