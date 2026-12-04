// How a learner's lesson was completed, as the learner progress screen names it.
// OP164 (batch 2): on_open = the lesson's Completion switch was Off, so opening it completed it.

export function completionMethodLabel(m: string | null): string {
  if (m === 'override') return 'Override';
  if (m === 'quiz_passed' || m === 'quiz_pass') return 'Quiz pass';
  if (m === 'on_open') return 'Opened';
  return 'Engagement';
}

export function completionMethodClass(m: string | null): string {
  if (m === 'override') return 'lesson__method--override';
  if (m === 'quiz_passed' || m === 'quiz_pass') return 'lesson__method--quiz-pass';
  if (m === 'on_open') return 'lesson__method--opened';
  return 'lesson__method--engagement';
}
