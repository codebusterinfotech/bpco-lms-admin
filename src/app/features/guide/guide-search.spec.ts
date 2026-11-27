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
const everyone: (roles: readonly GuideRole[]) => boolean = () => true;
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
    // Once every topic is written, the top results for "remove" are the Storage sections themselves.
    const remove = searchGuide(index, 'remove', everyone);
    expect(remove.some((h) => h.topic === 'storage' && /delet/i.test(h.title))).toBe(true);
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
  it('topic b: list and table text is found, with the words people use for it', () => {
    const where = (q: string) => searchGuide(index, q, everyone).filter((h) => h.topic === 'courses').map((h) => h.fragment);
    expect(where('slug')).toContain('create');
    expect(where('mp4')).toContain('types');
    // A file type finds the content types only, not every page that mentions videos.
    expect(searchGuide(index, 'mp4', everyone).map((h) => `${h.topic}#${h.fragment}`)).toEqual(['courses#types']);
    expect(where('youtube link')).toContain('types');
    expect(where('chapter')).toContain('modules');
    expect(where('co-author')).toContain('collaborators');
    expect(searchGuide(index, 'slug', everyone).some((h) => h.kind === 'term' && h.title === 'Slug')).toBe(true);
  });

  it('topic b is for admins and instructors only', () => {
    expect(searchGuide(index, 'mp4', only('manager')).some((h) => h.topic === 'courses')).toBe(false);
    expect(searchGuide(index, 'mp4', only('instructor')).some((h) => h.topic === 'courses')).toBe(true);
  });
  it('topic c: a publishing problem finds its fix in the Publishing topic, and other words count', () => {
    const first = searchGuide(index, "why can't I publish", everyone)[0];
    expect(`${first.kind}:${first.topic}#${first.fragment}`).toBe('fix:publishing#f-cant-publish');
    expect(searchGuide(index, 'unpublish', everyone).some((h) => h.topic === 'publishing' && h.fragment === 'archive')).toBe(true);
    expect(searchGuide(index, 'slug locked', everyone).some((h) => h.kind === 'fix' && h.fragment === 'f-slug-locked')).toBe(true);
  });
  it('topic d: a locked lesson finds its fix, and schedule words find the drip topic', () => {
    expect(searchGuide(index, 'lesson locked', everyone).some((h) => h.kind === 'fix' && h.fragment === 'f-lesson-locked')).toBe(true);
    expect(searchGuide(index, 'unlocks field', everyone).some((h) => h.topic === 'drip' && h.fragment === 'f-unlocks-missing')).toBe(true);
    expect(searchGuide(index, 'fixed date', everyone).some((h) => h.topic === 'drip' && h.fragment === 'scheduled')).toBe(true);
  });
  it('topic e: other words for due dates and cancelling find the Enrolments topic', () => {
    expect(searchGuide(index, 'deadline', everyone).some((h) => h.topic === 'enrolments' && h.fragment === 'due')).toBe(true);
    expect(searchGuide(index, 'unenrol', everyone).some((h) => h.topic === 'enrolments' && h.fragment === 'cancel')).toBe(true);
  });
  it('topic h: a wrong name and other certificate words find the Certificates topic', () => {
    expect(searchGuide(index, 'name wrong certificate', everyone).some((h) => h.kind === 'fix' && h.fragment === 'f-cert-name-wrong')).toBe(true);
    expect(searchGuide(index, 'revoked', everyone).some((h) => h.topic === 'certificates' && h.fragment === 'reissue')).toBe(true);
  });
  it('topic i: people words find the People topic and its fixes', () => {
    expect(searchGuide(index, 'csv', everyone).some((h) => h.topic === 'people' && h.fragment === 'users')).toBe(true);
    expect(searchGuide(index, 'reporting manager', everyone).some((h) => h.kind === 'fix' && h.fragment === 'f-manager-not-listed')).toBe(true);
  });
  it('topic f: storage and deleting words find the Storage topic and its fixes', () => {
    expect(searchGuide(index, 'quota', everyone).some((h) => h.topic === 'storage' && h.fragment === 'counts')).toBe(true);
    // "retention" finds the keep-time parts only, not every text with the word "keep" (seen in the browser).
    const retention = searchGuide(index, 'retention', everyone);
    expect(retention.some((h) => h.topic === 'storage' && h.fragment === 'keep')).toBe(true);
    expect(retention.some((h) => h.kind === 'fix')).toBe(false);
    expect(searchGuide(index, "can't delete a lesson", everyone).some((h) => h.kind === 'fix' && h.fragment === 'f-lesson-cant-delete')).toBe(true);
  });
});
