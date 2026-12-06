// OP164 to OP166 (batch 2): how a learner's lesson was completed, as the learner progress screen names it.
import { completionMethodClass, completionMethodLabel } from './completion-method';

describe('completionMethodLabel (OP164)', () => {
  it('names a lesson completed by opening it (Completion switch Off) "Opened"', () => {
    expect(completionMethodLabel('on_open')).toBe('Opened');
    expect(completionMethodClass('on_open')).toBe('lesson__method--opened');
  });

  it('keeps the existing names', () => {
    expect(completionMethodLabel('override')).toBe('Override');
    expect(completionMethodLabel('quiz_passed')).toBe('Quiz pass');
    expect(completionMethodLabel('engagement')).toBe('Engagement');
    expect(completionMethodLabel(null)).toBe('Engagement');
  });
});
