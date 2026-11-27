// OP97: the guide is static data; these checks keep it consistent as topics are added.
import { routes } from '../../app.routes';
import { GUIDE_CONTENT } from './guide-content';
import { GUIDE_FIXES, GUIDE_HOME_FIXES, guideFix } from './guide-fixes';
import { GUIDE_RECIPES, guideRecipe } from './guide-recipes';
import { GUIDE_TERMS, guideTerm } from './guide-glossary';
import { parseGuideText, plainGuideText } from './guide-text';
import { GUIDE_TOPICS, guideTopic } from './guide-topics';
import { GuideBlock, GuideText } from './guide.types';

/** Every piece of text in a list of blocks. */
function texts(blocks: readonly GuideBlock[]): GuideText[] {
  return blocks.flatMap((b): GuideText[] => {
    switch (b.kind) {
      case 'quick': return b.steps.map((s) => s.text);
      case 'p': case 'callout': return [b.text];
      case 'list': return [...b.items];
      case 'table': return b.rows.flatMap((r) => [...r]);
      case 'roles': return b.items.map((i) => i.text);
      case 'cards': return b.items.map((i) => i.text);
      case 'topbar': return b.pins.map((p) => p.text);
      case 'banners': return b.items.flatMap((i) => [i.banner, i.what]);
      default: return [];
    }
  });
}
/** Text of the recipes and fixes too. */
const extraTexts = (): GuideText[] => [
  ...GUIDE_RECIPES.flatMap((r) => [...r.steps.map((s) => s.text), r.done]),
  ...GUIDE_FIXES.flatMap((f) => [f.why, f.fix]),
];
const allBlocks = () => Object.values(GUIDE_CONTENT).flatMap((c) => [...(c.intro ?? []), ...c.sections.flatMap((s) => s.blocks)]);

describe('guide text markup', () => {
  it('splits bold, button chips, glossary words and menu paths', () => {
    expect(parseGuideText('Click [[Publish]] in `Settings › General`, a **must** for each {{cohort}} or {{signatory|signer}}.')).toEqual([
      { kind: 'text', text: 'Click ' },
      { kind: 'ui', text: 'Publish' },
      { kind: 'text', text: ' in ' },
      { kind: 'path', text: 'Settings › General' },
      { kind: 'text', text: ', a ' },
      { kind: 'bold', text: 'must' },
      { kind: 'text', text: ' for each ' },
      { kind: 'term', key: 'cohort', text: null },
      { kind: 'text', text: ' or ' },
      { kind: 'term', key: 'signatory', text: 'signer' },
      { kind: 'text', text: '.' },
    ]);
  });

  it('reads ((topic-id)) as a link to another topic, shown with its title in plain words', () => {
    expect(parseGuideText('See ((publishing)).')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'topic', id: 'publishing' },
      { kind: 'text', text: '.' },
    ]);
    expect(plainGuideText('See ((publishing)).', (k) => k)).toBe('See Publishing.');
  });

  it('gives plain words for search', () => {
    expect(plainGuideText('Each {{cohort}} and [[Log out]]', (k) => guideTerm(k)!.title)).toBe('Each cohort and Log out');
  });
});

describe('guide content', () => {
  it('every topic with content is a known topic, and is not marked "soon"', () => {
    for (const id of Object.keys(GUIDE_CONTENT)) {
      expect(guideTopic(id), id).toBeTruthy();
      expect(guideTopic(id)!.soon, id).toBeFalsy();
    }
  });

  it('every glossary word used in the text exists', () => {
    const used = [...texts(allBlocks()), ...extraTexts()].flatMap((t) => parseGuideText(t)).filter((t) => t.kind === 'term');
    expect(used.length).toBeGreaterThan(0);
    for (const t of used) expect(guideTerm((t as { key: string }).key), (t as { key: string }).key).toBeTruthy();
  });

  it('every topic link in the text points to a real topic', () => {
    const used = [...texts(allBlocks()), ...extraTexts()].flatMap((t) => parseGuideText(t)).filter((t) => t.kind === 'topic');
    expect(used.length).toBeGreaterThan(0);
    for (const t of used) expect(guideTopic((t as { id: string }).id), (t as { id: string }).id).toBeTruthy();
  });

  it('every table row has one cell per column', () => {
    const tables = allBlocks().filter((b) => b.kind === 'table');
    expect(tables.length).toBeGreaterThan(0);
    for (const t of tables) if (t.kind === 'table') for (const r of t.rows) expect(r.length, r[0]).toBe(t.head.length);
  });

  it('every glossary entry points to a topic', () => {
    for (const g of GUIDE_TERMS) expect(GUIDE_TOPICS.some((t) => t.id === g.see), g.key).toBe(true);
  });

  it('every "Open" link is a real admin route', () => {
    const shell = routes.find((r) => r.path === '' && r.children)!;
    const paths = new Set(shell.children!.map((r) => '/' + (r.path ?? '')));
    const cards = allBlocks().flatMap((b) => (b.kind === 'cards' ? b.items : []));
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) expect(paths.has(c.route), `${c.name} → ${c.route}`).toBe(true);
    for (const r of GUIDE_RECIPES) for (const s of r.steps) if (s.open) expect(paths.has(s.open.route), `${r.id} → ${s.open.route}`).toBe(true);
  });

  it('section ids are unique within each topic', () => {
    for (const [id, c] of Object.entries(GUIDE_CONTENT)) {
      const ids = c.sections.map((s) => s.id);
      expect(new Set(ids).size, id).toBe(ids.length);
    }
  });

  it('recipes and fixes point to things that exist', () => {
    expect(new Set(GUIDE_RECIPES.map((r) => r.id)).size).toBe(GUIDE_RECIPES.length);
    expect(new Set(GUIDE_FIXES.map((f) => f.id)).size).toBe(GUIDE_FIXES.length);
    for (const r of GUIDE_RECIPES) if (r.next) expect(guideRecipe(r.next), r.id).toBeTruthy();
    for (const f of GUIDE_FIXES) expect(guideTopic(f.topic), f.id).toBeTruthy();
    const listed = allBlocks().flatMap((b) => (b.kind === 'fixes' ? b.ids : []));
    for (const id of [...GUIDE_HOME_FIXES, ...listed]) expect(guideFix(id), id).toBeTruthy();
  });
});
