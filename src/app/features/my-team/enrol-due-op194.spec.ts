// OP194 (batch 6): the course's Default due date is used on every enrol path.
// OP197: the confirm text when certificates are turned on after learners completed.
import { startDueMode } from './manager-enrol-wizard.component';
import { dueLineFor } from '../users/bulk-user-modal.component';
import { certificatesOnMessage } from '../courses/settings/course-settings.component';

describe('Default due date and certificates-on texts (OP194, OP197)', () => {
  it('DU-01 the manager wizard starts on the course default only when the course has one', () => {
    expect(startDueMode(14)).toBe('course_default');
    expect(startDueMode(0)).toBe('course_default');
    expect(startDueMode(null)).toBe('none');
    expect(startDueMode(undefined)).toBe('none');
  });

  it('DU-02 Users > Enrol in course says which due date the course gives', () => {
    expect(dueLineFor(14)).toBe('Due date: 14 days after enrolment (course default).');
    expect(dueLineFor(1)).toBe('Due date: 1 day after enrolment (course default).');
    expect(dueLineFor(null)).toBe('No due date (the course has no default).');
  });

  it('CO-01 the certificates-on confirm counts the learners, "1 learner" for one', () => {
    expect(certificatesOnMessage(3)).toBe('3 learners completed this course while certificates were off. Turning certificates on issues a certificate to each of them now, and each gets a "Certificate earned" notice. Their certificate expires on the same day as their completion, as set by Validity period.');
    expect(certificatesOnMessage(1).startsWith('1 learner completed this course')).toBe(true);
  });
});
