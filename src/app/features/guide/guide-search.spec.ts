// OP97 part 4: guide search (pure logic, no page).
import { GUIDE_CONTENT } from './guide-content';
import { guideFix } from './guide-fixes';
import { guideTerm } from './guide-glossary';
import { GUIDE_NEWS } from './guide-news';
import { guideRecipe } from './guide-recipes';
import { buildGuideIndex, guideQueryWords, searchGuide } from './guide-search';
import { guideTopic } from './guide-topics';
import { GuideRole } from './guide.types';

const index = buildGuideIndex();
const everyone = (_roles: readonly GuideRole[]) => true;
const only = (role: GuideRole) => (roles: readonly GuideRole[]) => roles.includes(role);
const titles = (q: string, visible = everyone) => searchGuide(index, q, visible).map((h) => `${h.kind}:${h.title}`);

describe('guide search', () => {
  it('drops filler words and adds the other words people use', () => {
    expect(guideQueryWords("How do I remove a user? Why can't I")).toEqual([['remove', 'delete'], ['user']]);
    expect(guideQueryWords('2FA')).toEqual([['2fa', 'two-factor']]);
    expect(guideQueryWords('   ')).toEqual([]);
  });

  it('a job finds its recipe first', () => {
    expect(titles('how do I assign a course to a department')[0]).toBe('recipe:Assign a course to a department');
    expect(titles('signature')[0]).toBe('recipe:Change who signs certificates');
  });

  it('a problem finds its fix first', () => {
    expect(titles('greyed out')[0]).toBe("fix:Re-enrol is greyed out");
    expect(titles('certificate not issued')[0]).toBe('fix:A certificate was not issued');
  });

  it('other words count: 2FA finds two-factor, remove finds delete, left finds deactivate', () => {
    expect(titles('2FA')).toEqual(expect.arrayContaining(['fix:Every page sends me to two-factor setup', 'term:Two-factor sign-in', 'menu:General']));
    expect(titles('remove')).toContain('topic:Storage and deleting');
    expect(titles('someone left')).toContain('recipe:Deactivate someone who left');
  });

  it('menu items and glossary words are found by name', () => {
    expect(titles('cohort')).toEqual(expect.arrayContaining(['menu:Cohorts', 'term:Cohort']));
  });

  it('"Show for" one role leaves out what is not for it', () => {
    const forInstructor = titles('course', only('instructor'));
    expect(forInstructor).toContain('recipe:Add your first course');
    expect(forInstructor).not.toContain('recipe:Assign a course to a department');
  });

  it('nothing for a word that is not in the guide', () => {
    expect(searchGuide(index, 'xyzzy', everyone)).toEqual([]);
  });

  it('marks the matching words in the snippet', () => {
    const hit = searchGuide(index, 'deactivated', everyone).find((h) => h.kind === 'recipe')!;
    expect(hit.snippet.filter((s) => s.mark).map((s) => s.text.toLowerCase())).toContain('deactivated');
  });

  it('every result opens a place that exists', () => {
    for (const e of index) {
      expect(guideTopic(e.topic), e.title).toBeTruthy();
      const f = e.fragment;
      if (!f) continue;
      if (f.startsWith('r-')) expect(guideRecipe(f.slice(2)), f).toBeTruthy();
      else if (f.startsWith('f-')) expect(guideFix(f.slice(2)), f).toBeTruthy();
      else if (f.startsWith('g-')) expect(guideTerm(f.slice(2)), f).toBeTruthy();
      else if (f.startsWith('n-')) expect(GUIDE_NEWS.some((r) => r.items.some((n) => `n-${n.id}` === f)), f).toBe(true);
      else expect(GUIDE_CONTENT[e.topic]?.sections.some((s) => s.id === f), `${e.topic}#${f}`).toBe(true);
    }
  });

  it("What's new entries are found and open on the What's new page", () => {
    const hit = searchGuide(index, 'reorder', everyone).find((h) => h.kind === 'news');
    expect(hit?.title).toBe('Reordering courses keeps their Updated date');
    expect(hit?.topic).toBe('whats-new');
  });
});
