// LF54: "1 lesson" / "2 lessons" everywhere a count sits before a word.
import { PluralPipe } from './plural.pipe';

describe('PluralPipe (LF54)', () => {
  const pipe = new PluralPipe();

  it('uses the single word for exactly 1', () => {
    expect(pipe.transform(1, 'lesson')).toBe('1 lesson');
    expect(pipe.transform(1, 'completed lesson')).toBe('1 completed lesson');
  });

  it('adds "s" for 0 and for more than 1', () => {
    expect(pipe.transform(0, 'lesson')).toBe('0 lessons');
    expect(pipe.transform(2, 'lesson')).toBe('2 lessons');
    expect(pipe.transform(12, 'completed lesson')).toBe('12 completed lessons');
  });

  it('takes a given plural word, and treats a missing count as 0', () => {
    expect(pipe.transform(3, 'person', 'people')).toBe('3 people');
    expect(pipe.transform(null, 'lesson')).toBe('0 lessons');
    expect(pipe.transform(undefined, 'lesson')).toBe('0 lessons');
  });
});
