// src/app/features/guide/guide-search.ts
// OP97 part 4: search the whole guide in the browser (no server). Every word typed must match; other
// words people use also count ("remove" finds delete, "2FA" finds two-factor).
import { GUIDE_CONTENT } from './guide-content';
import { GUIDE_FIXES, GUIDE_HOME_FIXES } from './guide-fixes';
import { GUIDE_TERMS, guideTerm } from './guide-glossary';
import { GUIDE_NEWS } from './guide-news';
import { GUIDE_RECIPES } from './guide-recipes';
import { plainGuideText } from './guide-text';
import { GUIDE_HOME_ID, GUIDE_TOPICS, guideTopic } from './guide-topics';
import { GuideBlock, GuideIconName, GuideRole, GuideText } from './guide.types';

export type GuideHitKind = 'recipe' | 'fix' | 'menu' | 'section' | 'term' | 'topic' | 'news';

/** Group order and labels in the results list. */
export const GUIDE_HIT_GROUPS: readonly { kind: GuideHitKind; label: string }[] = [
  { kind: 'recipe', label: 'How do I…?' },
  { kind: 'fix', label: "Why can't I…?" },
  { kind: 'menu', label: 'Menu' },
  { kind: 'section', label: 'Sections' },
  { kind: 'term', label: 'Glossary' },
  { kind: 'topic', label: 'Topics' },
  { kind: 'news', label: "What's new" },
];

export interface GuideEntry {
  kind: GuideHitKind;
  title: string;
  text: string;
  icon: GuideIconName;
  roles: readonly GuideRole[];
  /** Where it opens: /guide/<topic>#<fragment>. */
  topic: string;
  fragment: string | null;
  /** The topic is not written yet. */
  soon: boolean;
}

export interface GuideHit extends GuideEntry {
  score: number;
  /** A short piece of the text around the first match, split into marked and plain parts. */
  snippet: { text: string; mark: boolean }[];
}

const termTitle = (key: string) => guideTerm(key)?.title ?? key;
const plain = (t: GuideText) => plainGuideText(t, termTitle);

/** Plain words of the blocks that belong to a section (recipes, fixes and topics are indexed on their own). */
function blockText(b: GuideBlock): string[] {
  switch (b.kind) {
    case 'quick': return b.steps.flatMap((s) => [s.title, plain(s.text)]);
    case 'p': return [plain(b.text)];
    case 'h3': return [b.text];
    case 'list': return b.items.map(plain);
    case 'table': return [...b.head, ...b.rows.flatMap((r) => r.map(plain))];
    case 'callout': return [b.title, plain(b.text)];
    case 'roles': return b.items.flatMap((i) => [plain(i.text), ...i.chips]);
    case 'cards': return b.items.flatMap((i) => [i.name, plain(i.text)]);
    case 'topbar': return b.pins.flatMap((p) => [p.title, plain(p.text)]);
    case 'banners': return b.items.flatMap((i) => [plain(i.banner), i.link ?? '', plain(i.what)]);
    default: return [];
  }
}

/** Where a fix is shown: in its own topic when that topic lists it, else on the home page. */
function fixHome(id: string, topic: string): string {
  const listedIn = (t: string) =>
    (GUIDE_CONTENT[t]?.sections ?? []).some((s) => s.blocks.some((b) => b.kind === 'fixes' && b.ids.includes(id)));
  if (listedIn(topic)) return topic;
  return GUIDE_HOME_FIXES.includes(id) ? GUIDE_HOME_ID : topic;
}

export function buildGuideIndex(): GuideEntry[] {
  const out: GuideEntry[] = [];
  for (const t of GUIDE_TOPICS) {
    if (t.id === GUIDE_HOME_ID) continue;
    out.push({ kind: 'topic', title: t.title, text: `${t.lede} ${t.searchWords ?? ''}`.trim(), icon: t.icon, roles: t.roles, topic: t.id, fragment: null, soon: !!t.soon });
    const content = GUIDE_CONTENT[t.id];
    for (const s of content?.sections ?? []) {
      const own = s.blocks.flatMap(blockText).filter(Boolean).join(' ');
      if (own) out.push({ kind: 'section', title: s.title, text: own, icon: t.icon, roles: s.roles, topic: t.id, fragment: s.id, soon: false });
      for (const b of s.blocks) {
        if (b.kind !== 'cards') continue;
        for (const c of b.items) out.push({ kind: 'menu', title: c.name, text: plain(c.text), icon: c.icon, roles: c.roles, topic: t.id, fragment: s.id, soon: false });
      }
    }
  }
  for (const r of GUIDE_RECIPES) {
    const text = [r.summary, ...r.steps.map((s) => plain(s.text)), plain(r.done)].join(' ');
    out.push({ kind: 'recipe', title: r.title, text, icon: r.icon, roles: r.roles, topic: GUIDE_HOME_ID, fragment: `r-${r.id}`, soon: false });
  }
  for (const f of GUIDE_FIXES) {
    const where = fixHome(f.id, f.topic);
    out.push({ kind: 'fix', title: f.question, text: `${plain(f.why)} ${plain(f.fix)}`, icon: 'quiz', roles: f.roles, topic: where, fragment: `f-${f.id}`, soon: !GUIDE_CONTENT[where] });
  }
  const glossary = guideTopic('glossary');
  for (const g of GUIDE_TERMS) {
    out.push({ kind: 'term', title: g.title, text: g.text, icon: 'abc', roles: glossary?.roles ?? [], topic: 'glossary', fragment: `g-${g.key}`, soon: !!glossary?.soon });
  }
  const news = guideTopic('whats-new');
  for (const n of GUIDE_NEWS.flatMap((r) => r.items)) {
    out.push({ kind: 'news', title: n.title, text: plain(n.text), icon: 'spark', roles: news?.roles ?? [], topic: 'whats-new', fragment: `n-${n.id}`, soon: !!news?.soon });
  }
  return out;
}

/** Other words people type, and the guide words they should also find. */
const OTHER_WORDS: Readonly<Record<string, readonly string[]>> = {
  remove: ['delete'], erase: ['delete'], deleted: ['delete'],
  assign: ['enrol'], enroll: ['enrol'], enrollment: ['enrolment'], enrolled: ['enrol'],
  '2fa': ['two-factor'], otp: ['two-factor'], mfa: ['two-factor'], authenticator: ['two-factor'],
  login: ['sign in', 'sign-in'], signin: ['sign in', 'sign-in'], logout: ['log out'],
  greyed: ['grey', 'disabled'], grayed: ['greyed', 'grey'], disabled: ['greyed'], grey: ['greyed'],
  cert: ['certificate'], certificates: ['certificate'], signature: ['signatory', 'sign'], signer: ['signatory'],
  billing: ['plan', 'payment'], pay: ['payment', 'plan'], upgrade: ['plan'], subscription: ['plan'],
  sidebar: ['side menu', 'menu'], navigation: ['menu'],
  notification: ['bell', 'notice'], notifications: ['bell', 'notice'],
  left: ['deactivate'], fired: ['deactivate'], leaver: ['deactivate'], resigned: ['deactivate'],
  batch: ['cohort'], group: ['cohort', 'department'], staff: ['user', 'people'], employee: ['user', 'people'],
  learners: ['learner'], users: ['user'], courses: ['course'],
  chapter: ['module'], section: ['module'], modules: ['module'], lessons: ['lesson'],
  reorder: ['drag', 'order'], move: ['drag', 'reorder'], sort: ['order'],
  // File types (MP4, MP3…) are in the text already; mapping them to "video" put unrelated video hits first.
  podcast: ['audio'], clip: ['video'],
  document: ['pdf'], article: ['text'], images: ['image', 'gallery'], photo: ['image', 'gallery'], picture: ['image', 'cover'],
  url: ['link', 'slug'], website: ['link'], size: ['limit'], big: ['limit'], large: ['limit'],
  coauthor: ['collaborator'], 'co-author': ['collaborator'], share: ['collaborator'], editor: ['collaborator'],
  thumbnail: ['cover', 'thumbnail'],
  live: ['publish', 'published'], launch: ['publish'], unpublish: ['archive'], hide: ['archive'], retire: ['archive'],
  'read-only': ['archived'], locked: ['fixed', 'read-only'],
  deadline: ['due date', 'due'], late: ['overdue'], expiry: ['expired', 'validity'], expire: ['expired', 'validity'],
  add: ['invite'], hire: ['invite'], joiner: ['invite', 'cohort'], csv: ['import'], excel: ['import'], spreadsheet: ['import'],
  boss: ['reporting manager', 'manager'], team: ['my team'],
  space: ['storage'], quota: ['storage', 'plan'], gb: ['storage'], full: ['storage'], trash: ['delete', 'deleted'], bin: ['delete', 'deleted'],
  restore: ['deleted'], undelete: ['restore', 'deleted'], retention: ['kept', 'keep deleted'], purge: ['removed', 'delete'],
  diploma: ['certificate'], award: ['certificate'], signed: ['signatory'], qr: ['verify'], reissue: ['re-issue'], revoked: ['revoke'],
  unenrol: ['cancel'], unenroll: ['cancel'], reminder: ['remind', 'reminder'], nudge: ['reminder'],
};
const STOP = new Set(['how', 'do', 'i', 'a', 'an', 'the', 'to', 'can', 'cant', "can't", 'why', 'my', 'is', 'of', 'in', 'on', 'for', 'what', 'where']);

/** The query as words, each with the other words that also count for it. */
export function guideQueryWords(query: string): string[][] {
  return query
    .toLowerCase()
    .replace(/[?.,!"“”'’]/g, (c) => (c === "'" || c === '’' ? '' : ' '))
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => [w, ...(OTHER_WORDS[w] ?? [])]);
}

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A word matches at the start of a word only: "sign" finds "signs", not "assign". */
const wordStart = (w: string) => new RegExp(`(?<![a-z0-9])${escape(w)}`, 'i');

function snippetOf(text: string, words: string[][]): GuideHit['snippet'] {
  const all = words.flat();
  let at = -1;
  for (const w of all) {
    const k = text.search(wordStart(w));
    if (k >= 0 && (at < 0 || k < at)) at = k;
  }
  const from = at > 60 ? text.lastIndexOf(' ', at - 40) + 1 : 0;
  let piece = text.slice(from, from + 150);
  if (from + 150 < text.length) piece = piece.slice(0, piece.lastIndexOf(' ')) + '…';
  if (from > 0) piece = '…' + piece;
  // Split around every match, longest words first so "two-factor" wins over "two".
  const sorted = [...new Set(all)].sort((a, b) => b.length - a.length).map(escape);
  if (!sorted.length) return [{ text: piece, mark: false }];
  const re = new RegExp(`((?<![a-z0-9])(?:${sorted.join('|')}))`, 'ig');
  return piece.split(re).filter(Boolean).map((p) => ({ text: p, mark: sorted.some((w) => new RegExp(`^${w}$`, 'i').test(p)) }));
}

/**
 * Search the guide. `visible` applies the "Show for" choice. Results: written parts before "soon"
 * topics, recipes and fixes first, title matches above text matches; at most `limit`.
 */
export function searchGuide(index: readonly GuideEntry[], query: string, visible: (roles: readonly GuideRole[]) => boolean, limit = 12): GuideHit[] {
  const words = guideQueryWords(query);
  if (!words.length) return [];
  const tests = words.map((alts) => alts.map(wordStart));
  const bonus: Record<GuideHitKind, number> = { recipe: 3, fix: 3, menu: 1, section: 0, term: 1, topic: 0, news: -1 };
  return index
    .filter((e) => visible(e.roles))
    .map((e) => {
      const hay = `${e.title} ${e.text}`;
      let score = 0;
      for (const alts of tests) {
        if (!alts.some((re) => re.test(hay))) return null;
        score += alts.some((re) => re.test(e.title)) ? 4 : 1;
      }
      score += bonus[e.kind] - (e.soon ? 3 : 0);
      return { ...e, score, snippet: snippetOf(e.text || e.title, words) } as GuideHit;
    })
    .filter((h): h is GuideHit => !!h)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
